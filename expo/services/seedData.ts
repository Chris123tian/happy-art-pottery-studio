import { Class, Instructor, GalleryImage, Event, SiteSettings, Testimonial, PriceList, ServiceItem } from '@/types';

export const seedClasses: Class[] = [
  {
    id: '1',
    title: 'Wheel Throwing',
    description:
      'Learn the art of shaping clay on the pottery wheel. Perfect for individuals, groups, parties, schools, and organizations. Includes wheel throwing and free hand modeling.',
    level: 'beginner',
    category: 'pottery',
    featured: true,
  },
  {
    id: '2',
    title: 'Pot Painting',
    description:
      'Express your creativity through ceramic painting. Decorate pre-made pottery pieces with glazes and colors. Great for all skill levels and group activities.',
    level: 'beginner',
    category: 'painting',
    featured: true,
  },
];

export const seedInstructors: Instructor[] = [];

export const seedGallery: GalleryImage[] = [];

export const seedEvents: Event[] = [];

export const seedPriceList: PriceList = {
  potMaking: {
    title: 'POT MAKING',
    subcategories: [
      {
        label: 'Weekdays (Mon-Fri, except Wed)',
        items: [
          { label: 'Small group', persons: '1-7 persons', duration: '2 hrs', amount: 'GHS 320/person' },
          { label: 'Large group', persons: '8+ persons', duration: '2 hrs', amount: 'GHS 290/person' },
        ],
      },
      {
        label: 'Weekends (Sat) & Holidays',
        items: [
          { label: 'Small group', persons: '1-7 persons', duration: '2 hrs', amount: 'GHS 370/person' },
          { label: 'Large group', persons: '8+ persons', duration: '2 hrs', amount: 'GHS 340/person' },
        ],
      },
    ],
  },
  potPainting: {
    title: '',
    items: [
      { label: 'Pot Painting (depends on the size of the pot)', amount: 'GHS 200 and above' },
      { label: 'Lamp & Shade Painting (per person)', amount: 'GHS 600' },
      { label: 'Textured Art (per person)', amount: 'GHS 290' },
      { label: 'Pot Designing (depends on the size of the pot)', amount: 'GHS 200 and above' },
      { label: 'Paint your own pots (made yourself at Happy Art)', amount: 'GHS 150' },
    ],
  },
  notes: [
    'Groups of 20 or more may call for a customized class',
    'Payment is either by cash or momo: 0243418149 (Mariam Ideall)',
    'Bookings need a 30% deposit, which is non-refundable if you fail to attend the class',
    'All sessions last about 2 hours',
  ],
};

export const seedServices: ServiceItem[] = [
  {
    id: 'shop',
    title: 'Ceramics Sales',
    description: 'Browse our collection of beautiful handmade pots and ceramic pieces — perfect gifts or home décor.',
    image: '',
  },
  {
    id: 'parties',
    title: 'Birthday Parties',
    description: 'Host your birthday at Happy Art! Every guest makes a piece to take home as a unique souvenir. 1–100 guests.',
    image: '',
  },
  {
    id: 'schools',
    title: 'Schools & Corporates',
    description: 'Team-building, school trips, and organisation visits. We accommodate groups of any size with advance booking.',
    image: '',
  },
];

export const seedSettings: SiteSettings = {
  studioName: 'Happy Art',
  tagline: 'Creating Beautiful Pottery Together',
  phone: '0244311110',
  whatsapp: '0244311110',
  email: 'happyartghana@gmail.com',
  address: 'Shiashie, near GS Plaza Hotel, adjacent Ghana Chamber of Mines, Accra, Ghana',
  openingHours: {
    monday: '1:00 PM - 5:30 PM',
    tuesday: '1:00 PM - 5:30 PM',
    wednesday: 'Closed',
    thursday: '1:00 PM - 5:30 PM',
    friday: '1:00 PM - 5:30 PM',
    saturday: '1:00 PM - 5:30 PM',
    sunday: 'Closed',
  },
  socialMedia: {
    facebook: 'https://facebook.com/happyartstudio',
    instagram: 'https://instagram.com/happyartstudio',
    twitter: 'https://twitter.com/happyartstudio',
    snapchat: '',
  },
  heroImage: '',
  heroImages: [],
  aboutImage: '',
  description:
    'Happy Art is a family-run pottery studio located in Shiashie, Accra. We offer pottery classes for individuals, groups, parties, schools, and organizations. Our experienced instructors teach wheel throwing, hand building, and pot painting. We also have beautiful handmade pots and ceramic pieces for sale.',
  priceList: seedPriceList,
  closedDays: [{ dateISO: '2027-01-01', message: 'Happy Art is closed on January 1, 2027 (New Year\'s Day). Please choose another day.' }],
  services: seedServices,
};

export const seedTestimonials: Testimonial[] = [];
