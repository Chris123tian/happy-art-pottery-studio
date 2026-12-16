export const DISCLAIMER_TITLE = 'Happy Art Disclaimer';

export type DisclaimerSection = {
  key: 'time' | 'firing' | 'collect' | 'refund';
  heading: string;
  body: string;
  options?: string[];
  optionsIntro?: string;
};

// Wording taken from the Happy Art disclaimer PDF, grouped into sections for readability.
export const DISCLAIMER_SECTIONS: DisclaimerSection[] = [
  {
    key: 'time',
    heading: 'Firing time: 2–4 weeks',
    body: 'It typically takes 2–4 weeks for pottery pieces to be fired and ready for pickup. We kindly ask for your patience during this process; our kiln is quite large and needs to be fully loaded with smaller pieces before firing.',
    optionsIntro: 'For clients who are unable to wait that long, we offer a few alternatives:',
    options: [
      'Choose a ready-made item from our collection to take home immediately after the session.',
      'Take your piece leather-hard (usually ready within 1–2 days) and have it fired in your destination country. We’ll guide you on how to safely transport your piece in this state if you choose this option.',
      'Arrange for someone to pick up your items on your behalf once it is fired and ready for collection.',
    ],
  },
  {
    key: 'firing',
    heading: 'Firing risks',
    body: 'Happy Art takes the utmost care in handling and firing all pottery items created in our studio. However, due to the unpredictable nature of the firing process, Happy Art cannot be held responsible for any damage or cracking that may occur during firing. By participating in our pottery sessions or classes, customers acknowledge that such occurrences are a normal part of pottery-making and are beyond the control of Happy Art or its staff.',
  },
  {
    key: 'collect',
    heading: 'Collect within 3 months',
    body: 'Fired pottery pieces must be collected within three (3) months of completion. Items not collected within this period will be discarded to make room for other pieces.',
  },
  {
    key: 'refund',
    heading: 'No refunds for breakages',
    body: 'Refunds cannot be made due to breakages or unexpected outcomes from the firing process, as these are natural risks of pottery-making.',
  },
];

export const DISCLAIMER_CLOSING =
  'Thank you for understanding the nature of pottery-making and for choosing to create with us. We can’t wait to see what you create!';
