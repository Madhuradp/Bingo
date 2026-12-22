import type { Deck } from '../shared/types.ts';

// Ready-made packs. A word appears in only one pack, so that in the
// many-categories game every card has one right home. (That is why Orange is
// in neither Fruits nor Colours.) `npm test` checks this.
const packs: Record<string, string[]> = {
  Fruits: ['Apple', 'Mango', 'Banana', 'Kiwi', 'Guava', 'Papaya', 'Grapes', 'Pineapple', 'Lychee', 'Watermelon', 'Pomegranate', 'Chikoo'],
  Colours: ['Pink', 'Yellow', 'Blue', 'Red', 'Green', 'Purple', 'White', 'Black', 'Brown', 'Grey'],
  Flowers: ['Rose', 'Lily', 'Tulip', 'Daisy', 'Lotus', 'Jasmine', 'Sunflower', 'Marigold', 'Hibiscus', 'Orchid'],
  Vehicles: ['Car', 'Bike', 'Train', 'Bus', 'Auto rickshaw', 'Truck', 'Scooter', 'Tram', 'Boat', 'Aeroplane'],
  Languages: ['German', 'English', 'French', 'Italian', 'Hindi', 'Marathi', 'Tamil', 'Spanish', 'Japanese', 'Bengali'],
  Animals: ['Tiger', 'Elephant', 'Monkey', 'Camel', 'Giraffe', 'Panda', 'Zebra', 'Goat', 'Horse', 'Rabbit'],
  'Street food': ['Vada pav', 'Pani puri', 'Samosa', 'Pav bhaji', 'Bhel puri', 'Momos', 'Dabeli', 'Kachori', 'Chole bhature', 'Kathi roll'],
  Sweets: ['Gulab jamun', 'Jalebi', 'Rasgulla', 'Kaju katli', 'Laddu', 'Barfi', 'Peda', 'Rasmalai', 'Mysore pak', 'Kheer'],
  'Bollywood films': ['Sholay', 'Lagaan', 'Dangal', '3 Idiots', 'Swades', 'Queen', 'Gully Boy', 'Andaz Apna Apna', 'Hera Pheri', 'Chak De! India'],
  Cricket: ['Googly', 'Yorker', 'Sixer', 'Wicket', 'Stumps', 'Umpire', 'Bouncer', 'No ball', 'Cover drive', 'Run out'],
  'Indian cities': ['Mumbai', 'Pune', 'Delhi', 'Jaipur', 'Chennai', 'Kolkata', 'Hyderabad', 'Lucknow', 'Kochi', 'Indore'],
  Festivals: ['Diwali', 'Holi', 'Eid', 'Christmas', 'Pongal', 'Onam', 'Navratri', 'Raksha Bandhan', 'Ganesh Chaturthi', 'Baisakhi'],
  Countries: ['India', 'Brazil', 'Japan', 'Egypt', 'France', 'Canada', 'Kenya', 'Nepal', 'Australia', 'Mexico'],
  Emojis: ['😂', '😎', '😭', '😡', '🥳', '😴', '🤯', '🥶', '🤡', '👻'],
};

export const BUILT_IN_DECKS: Deck[] = Object.entries(packs).map(([name, words]) => ({
  id: name.toLowerCase().replace(/\s+/g, '-'), name, words, custom: false,
}));
