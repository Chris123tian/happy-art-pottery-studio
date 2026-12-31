export interface Class {
  id: string;
  title: string;
  description: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  category: string;
  image?: string;
  featured: boolean;
}

export interface Booking {
  id: string;
  name: string;
  phone: string;
  numberOfPersons: number;
  date: string;
  day: string;
  email?: string;
  dateISO?: string;
  time?: string;
  classType: string;
  bookingMethod: 'whatsapp' | 'email' | 'message' | 'paystack';
  totalEstimate?: number;
  depositAmount?: number;
  serviceCharge?: number;
  chargeAmount?: number;
  depositPaid?: boolean;
  paymentReference?: string;
  paidAt?: string;
  receiptNumber?: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface Message {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface Instructor {
  id: string;
  name: string;
  title: string;
  bio: string;
  image: string;
  experience: string;
  specialties: string[];
  featured: boolean;
}

export interface GalleryImage {
  id: string;
  source: string;
  alt: string;
  category: 'pottery' | 'painting' | 'finished';
  featured: boolean;
}

export interface Event {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  duration: string;
  price: number;
  maxParticipants: number;
  currentParticipants: number;
  image: string;
  instructor: string;
  category: string;
}

export interface PriceItem {
  label: string;
  persons: string;
  duration: string;
  amount: string;
}

export interface PriceCategory {
  title: string;
  subcategories: {
    label: string;
    items: PriceItem[];
  }[];
}

export interface PriceList {
  potMaking: PriceCategory;
  potPainting: {
    title: string;
    items: { label: string; amount: string }[];
  };
  notes: string[];
}

export interface ServiceItem {
  id: string;
  title: string;
  description: string;
  image: string;
}

export interface ClosedDay {
  dateISO: string; // YYYY-MM-DD
  message: string; // shown to customers for this closed day
}

export interface SiteSettings {
  studioName: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  openingHours: {
    monday: string;
    tuesday: string;
    wednesday: string;
    thursday: string;
    friday: string;
    saturday: string;
    sunday: string;
  };
  socialMedia: {
    facebook: string;
    instagram: string;
    twitter: string;
    snapchat: string;
  };
  heroImage: string;
  heroImages: string[];
  aboutImage: string;
  description: string;
  priceList?: PriceList;
  services?: ServiceItem[];
  closedDays?: ClosedDay[];
}

export interface Review {
  id: string;
  name: string;
  text: string;
  rating: number;
  date: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface Testimonial {
  id: string;
  name: string;
  text: string;
  rating: number;
  date: string;
  image?: string;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  inStock: boolean;
  featured: boolean;
  createdAt?: string;
  updatedAt?: string;
}
