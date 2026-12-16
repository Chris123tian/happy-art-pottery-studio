import React, { useState, useCallback, memo } from 'react';
import { View, StyleSheet } from 'react-native';
import { ImageIcon } from 'lucide-react-native';
import { Skeleton } from './Skeleton';
import { Image } from 'expo-image';

interface OptimizedImageProps {
  uri: string | undefined;
  style: any;
  contentFit?: 'cover' | 'contain';
  priority?: 'low' | 'normal' | 'high';
  recyclingKey?: string;
  placeholderColor?: string;
  blurhash?: string;
  aspectRatio?: number;
  targetWidth?: number;
  showSkeleton?: boolean;
  transitionDuration?: number;
  onLoad?: () => void;
  onError?: () => void;
  fallbackUri?: string;
  /** Resize the frame to the photo's own shape so the whole image shows, edge to edge. */
  fitToImage?: boolean;
}

const DEFAULT_POTTERY_FALLBACK = '';

export function getProxyUrl(url: string, width?: number): string {
  if (!url) return '';
  if (!url.startsWith('http')) return url;
  if (url.includes('wsrv.nl')) return url;
  if (url.includes('cloudinary.com')) return url;
  if (url.includes('/api/images/')) return url;
  if (url.includes('unsplash.com')) return url;
  if (url.startsWith('data:image/')) return url;
  // Firebase Storage has its own CDN — proxy is counterproductive and slow
  if (url.includes('firebasestorage.googleapis.com')) return url;
  if (url.includes('firebasestorage.app')) return url;

  const encodedUrl = encodeURIComponent(url);
  let proxyUrl = `https://wsrv.nl/?url=${encodedUrl}&output=webp&q=80`;
  
  if (width) {
    proxyUrl += `&w=${Math.round(width)}`;
  }
  
  return proxyUrl;
}

/** Ask Cloudinary for a resized, auto-format, auto-quality copy (≈10x smaller). */
export function cloudinaryResize(url: string, width?: number): string {
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) return url;
  const [base, rest] = url.split('/image/upload/');
  if (!rest) return url;
  const firstSegment = rest.split('/')[0];
  // Already has a transformation (e.g. w_400,q_auto) — leave untouched
  if (/^[a-z]{1,3}_[^/]+/.test(firstSegment) && !/^v\d+$/.test(firstSegment)) return url;
  const w = width ? Math.min(1600, Math.round(width * 2)) : 1600;
  return `${base}/image/upload/f_auto,q_auto,c_limit,w_${w}/${rest}`;
}

export function fixFirebaseStorageUrl(url: string): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  // Firebase Storage for this project is shut off (HTTP 402) — these links can never load.
  if (trimmed.includes('firebasestorage.googleapis.com') || trimmed.includes('firebasestorage.app')) {
    return '';
  }

  if (trimmed.includes('firebasestorage.googleapis.com') || trimmed.includes('firebasestorage.app')) {
    if (!trimmed.includes('alt=media')) {
      const separator = trimmed.includes('?') ? '&' : '?';
      return `${trimmed}${separator}alt=media`;
    }
  }
  return trimmed;
}

function OptimizedImageComponent({
  uri,
  style,
  contentFit = 'cover',
  aspectRatio,
  blurhash,
  showSkeleton = true,
  transitionDuration = 200,
  priority,
  targetWidth,
  recyclingKey,
  onLoad,
  onError,
  fallbackUri,
  fitToImage = false,
}: OptimizedImageProps) {
  const [naturalRatio, setNaturalRatio] = useState<number | null>(null);
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [useRawUri, setUseRawUri] = useState(false);
  const [useFallbackImage, setUseFallbackImage] = useState(false);

  // Reset component state when uri or recyclingKey changes so updated images display immediately
  React.useEffect(() => {
    setHasError(false);
    setIsLoaded(false);
    setUseRawUri(false);
    setUseFallbackImage(false);
    setNaturalRatio(null);
  }, [uri, recyclingKey]);

  const fixedUri = fixFirebaseStorageUrl(uri || '');
  const isBase64 = fixedUri.startsWith('data:image/');
  const isCloudinary = fixedUri.includes('cloudinary.com');
  const isUnsplash = fixedUri.includes('unsplash.com') || fixedUri.includes('/api/images/');

  const activeUri = useFallbackImage ? (fallbackUri || DEFAULT_POTTERY_FALLBACK) : fixedUri;

  const finalUri = (!activeUri || useRawUri || isBase64)
    ? activeUri
    : isCloudinary
      ? cloudinaryResize(activeUri, targetWidth)
      : (targetWidth && !isUnsplash)
        ? getProxyUrl(activeUri, targetWidth)
        : activeUri;

  const handleError = useCallback(() => {
    console.warn('[OptimizedImage] Image load failed:', finalUri);
    const fallbackToUse = fallbackUri || DEFAULT_POTTERY_FALLBACK;
    if (finalUri !== activeUri && !useRawUri) {
      console.log('[OptimizedImage] Retrying with raw URI:', activeUri);
      setUseRawUri(true);
    } else if (!useFallbackImage && fallbackToUse && activeUri !== fallbackToUse) {
      console.log('[OptimizedImage] Falling back to default studio fallback image.');
      setUseFallbackImage(true);
      setUseRawUri(true);
    } else {
      setHasError(true);
      if (onError) onError();
    }
  }, [finalUri, activeUri, useRawUri, useFallbackImage, fallbackUri, onError]);

  const handleLoad = useCallback((e?: { source?: { width?: number; height?: number } }) => {
    const w = e?.source?.width;
    const h = e?.source?.height;
    if (fitToImage && w && h) {
      // Clamp so extreme panoramas or very tall shots don't break the card layout
      setNaturalRatio(Math.min(2.2, Math.max(0.6, w / h)));
    }
    setIsLoaded(true);
    if (onLoad) onLoad();
  }, [onLoad, fitToImage]);

  // When fitting to the photo's own shape, drop any fixed height from the
  // caller's style — otherwise the fixed box wins over aspectRatio and the
  // photo is cropped again.
  const baseStyle = fitToImage
    ? (Array.isArray(style) ? style : [style]).map((s: any) => {
        if (s && typeof s === 'object') {
          const { height, minHeight, maxHeight, ...rest } = s;
          return rest;
        }
        return s;
      })
    : style;
  const containerStyle = [
    baseStyle,
    { overflow: 'hidden' as const },
    aspectRatio ? { aspectRatio } : undefined,
    fitToImage && naturalRatio ? { aspectRatio: naturalRatio } : undefined,
  ];
  const effectiveFit = fitToImage ? 'contain' : contentFit;

  // No image, or it failed to load: show a calm placeholder instead of an endless shimmer
  if (!finalUri || hasError) {
    return (
      <View style={[...containerStyle, innerStyles.placeholderContainer]}>
        <ImageIcon color="#D4C4B5" size={28} />
      </View>
    );
  }

  return (
    <View style={containerStyle}>
      {!isLoaded && showSkeleton && (
        <Skeleton 
          width="100%" 
          height="100%" 
          style={StyleSheet.absoluteFill} 
        />
      )}
      <Image
        key={finalUri}
        source={{ uri: finalUri }}
        style={{ width: '100%', height: '100%' }}
        contentFit={effectiveFit}
        recyclingKey={recyclingKey}
        {...(blurhash ? { placeholder: blurhash } : {})}
        cachePolicy="memory-disk"
        transition={transitionDuration}
        priority={priority}
        onLoad={handleLoad}
        onError={handleError}
      />
    </View>
  );
}

const innerStyles = StyleSheet.create({
  placeholderContainer: {
    backgroundColor: '#F5F0EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export const OptimizedImage = memo(OptimizedImageComponent);
