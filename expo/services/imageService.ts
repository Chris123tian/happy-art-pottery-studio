import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { BACKEND_URL, apiFetch, getAdminToken } from './api';

const DEFAULT_MAX_SIZE_BYTES = 900 * 1024; // ~900KB target — loads fast, looks sharp

/**
 * Safely converts any URI (blob:, file:, data:, http:) into a permanent Data URI string.
 */
async function readAsDataUrl(uri: string): Promise<string> {
  if (!uri) return '';
  if (uri.startsWith('data:image/')) return uri;
  try {
    const res = await fetch(uri);
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve((reader.result as string) || uri);
      reader.onerror = () => resolve(uri);
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.warn('[ImageService] readAsDataUrl fetch failed, returning raw uri:', err);
    return uri;
  }
}

/**
 * Resizes and compresses an image URI into a high-quality JPEG Blob and Data URI.
 * Supports image sizes up to ~2.5MB with high resolution (up to 2560px).
 */
async function compressImageUri(
  uri: string,
  maxWidth = 2560,
  quality = 0.85,
  maxSizeBytes = DEFAULT_MAX_SIZE_BYTES
): Promise<{ blob: Blob; dataUrl: string }> {
  const baseDataUrl = await readAsDataUrl(uri);

  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      const compressed = await new Promise<{ blob: Blob; dataUrl: string }>((resolve, reject) => {
        const img = new window.Image();
        // Avoid setting crossOrigin for blob: or data: URIs to prevent browser security blocks
        if (uri.startsWith('http://') || uri.startsWith('https://')) {
          img.crossOrigin = 'anonymous';
        }

        img.onload = () => {
          try {
            let width = img.width;
            let height = img.height;

            if (width > maxWidth || height > maxWidth) {
              if (width > height) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
              } else {
                width = Math.round((width * maxWidth) / height);
                height = maxWidth;
              }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('Canvas context unavailable'));
              return;
            }

            ctx.drawImage(img, 0, 0, width, height);
            
            let currentQuality = quality;
            let dataUrl = canvas.toDataURL('image/jpeg', currentQuality);

            let byteString = atob(dataUrl.split(',')[1]);
            let mimeString = dataUrl.split(',')[0].split(':')[1].split(';')[0];
            let ab = new ArrayBuffer(byteString.length);
            let ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
              ia[i] = byteString.charCodeAt(i);
            }
            let blob = new Blob([ab], { type: mimeString });

            // If blob size exceeds maxSizeBytes (e.g. 2.5MB), incrementally adjust quality to fit under 2.5MB
            let attempts = 0;
            while (blob.size > maxSizeBytes && currentQuality > 0.4 && attempts < 4) {
              attempts++;
              currentQuality -= 0.1;
              dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
              byteString = atob(dataUrl.split(',')[1]);
              mimeString = dataUrl.split(',')[0].split(':')[1].split(';')[0];
              ab = new ArrayBuffer(byteString.length);
              ia = new Uint8Array(ab);
              for (let i = 0; i < byteString.length; i++) {
                ia[i] = byteString.charCodeAt(i);
              }
              blob = new Blob([ab], { type: mimeString });
            }

            // Create safe inline dataUrl fallback for Firestore (< 350KB to stay safely under Firestore 1MB doc limit)
            let safeDataUrl = dataUrl;
            if (safeDataUrl.length > 350000) {
              try {
                let fbWidth = width;
                let fbHeight = height;
                const maxFbDim = 600;
                if (fbWidth > maxFbDim || fbHeight > maxFbDim) {
                  if (fbWidth > fbHeight) {
                    fbHeight = Math.round((fbHeight * maxFbDim) / fbWidth);
                    fbWidth = maxFbDim;
                  } else {
                    fbWidth = Math.round((fbWidth * maxFbDim) / fbHeight);
                    fbHeight = maxFbDim;
                  }
                }
                const fbCanvas = document.createElement('canvas');
                fbCanvas.width = fbWidth;
                fbCanvas.height = fbHeight;
                const fbCtx = fbCanvas.getContext('2d');
                if (fbCtx) {
                  fbCtx.drawImage(img, 0, 0, fbWidth, fbHeight);
                  safeDataUrl = fbCanvas.toDataURL('image/jpeg', 0.65);
                }
              } catch (e) {
                console.warn('[ImageService] Safe Data URI resize fallback error:', e);
              }
            }

            resolve({ blob, dataUrl: safeDataUrl });
          } catch (err) {
            reject(err);
          }
        };

        img.onerror = (err) => reject(err);
        img.src = uri;
      });

      return compressed;
    } catch (err) {
      console.warn('[ImageService] Canvas compression skipped, using base data URL:', err);
    }
  }

  try {
    if (baseDataUrl.startsWith('data:image/')) {
      const byteString = atob(baseDataUrl.split(',')[1]);
      const mimeString = baseDataUrl.split(',')[0].split(':')[1].split(';')[0];
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([ab], { type: mimeString });
      return { blob, dataUrl: baseDataUrl };
    }
    const response = await fetch(uri);
    const blob = await response.blob();
    return { blob, dataUrl: baseDataUrl };
  } catch (e) {
    return { blob: new Blob([]), dataUrl: baseDataUrl };
  }
}

export const imageService = {
  async uploadImageToStorage(
    uri: string,
    _path: string,
    options?: { maxWidth?: number; quality?: number; maxSizeBytes?: number }
  ): Promise<string> {
    const maxWidth = options?.maxWidth ?? 1600;
    const quality = options?.quality ?? 0.8;
    const maxSizeBytes = options?.maxSizeBytes ?? 900 * 1024;

    console.log('[ImageService] Processing image before upload');
    const { blob } = await compressImageUri(uri, maxWidth, quality, maxSizeBytes);
    if (!blob || blob.size === 0) {
      throw new Error('Could not read the selected image. Please try a different picture.');
    }

    const res = await fetch(`${BACKEND_URL}/api/images`, {
      method: 'POST',
      headers: {
        'Content-Type': blob.type || 'image/jpeg',
        Authorization: `Bearer ${getAdminToken() || ''}`,
      },
      body: blob,
    });
    if (res.status === 401) {
      throw new Error('Your admin session has expired. Please log out and log in again.');
    }
    if (!res.ok) {
      throw new Error(`Image upload failed (${res.status}). Please try again.`);
    }
    const data = await res.json();
    console.log('[ImageService] Upload complete:', data.url);
    return data.url as string;
  },

  async pickAndUploadImage(options?: {
    allowsEditing?: boolean;
    aspect?: [number, number];
    quality?: number;
    storagePath?: string;
    maxWidth?: number;
    maxSizeBytes?: number;
  }): Promise<string | null> {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      throw new Error('Permission to access media library is required. Please enable permissions.');
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: Platform.OS === 'web' ? false : (options?.allowsEditing ?? false),
      aspect: options?.aspect,
      quality: options?.quality ?? 0.9,
    });

    if (result.canceled || !result.assets || !result.assets[0]) return null;
    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > 25 * 1024 * 1024) {
      throw new Error('The selected image is larger than 25MB. Please select an image under 25MB.');
    }
    return await this.uploadImageToStorage(asset.uri, options?.storagePath || 'image.jpg', {
      maxWidth: options?.maxWidth,
      quality: options?.quality,
      maxSizeBytes: options?.maxSizeBytes,
    });
  },

  async pickImage(options?: {
    allowsEditing?: boolean;
    aspect?: [number, number];
    quality?: number;
    storagePath?: string;
    maxWidth?: number;
    maxSizeBytes?: number;
  }): Promise<string | null> {
    return this.pickAndUploadImage(options);
  },

  async deleteImageFromStorage(imageUrl: string): Promise<void> {
    try {
      if (!imageUrl || typeof imageUrl !== 'string') return;
      const marker = '/api/images/';
      const i = imageUrl.indexOf(marker);
      if (i === -1) return;
      const id = imageUrl.slice(i + marker.length).split(/[?#]/)[0];
      await apiFetch(`/api/images/${id}`, { method: 'DELETE' });
    } catch (error: any) {
      console.warn('[ImageService] Could not delete image:', error?.message);
    }
  },
};
