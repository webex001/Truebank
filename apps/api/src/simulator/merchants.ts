import type { Category } from "@prisma/client";

export interface Merchant {
  name: string;
  category: Category;
  /** Typical spend range in major units (pounds / euros). */
  min: number;
  max: number;
}

export const MERCHANTS: Merchant[] = [
  { name: "Tesco", category: "GROCERIES", min: 8, max: 85 },
  { name: "Sainsbury’s", category: "GROCERIES", min: 6, max: 70 },
  { name: "Lidl", category: "GROCERIES", min: 5, max: 45 },
  { name: "Waitrose", category: "GROCERIES", min: 10, max: 60 },
  { name: "Pret A Manger", category: "EATING_OUT", min: 4, max: 14 },
  { name: "Nando’s", category: "EATING_OUT", min: 12, max: 40 },
  { name: "Costa Coffee", category: "EATING_OUT", min: 3, max: 9 },
  { name: "Deliveroo", category: "EATING_OUT", min: 15, max: 38 },
  { name: "Transport for Wales", category: "TRANSPORT", min: 3, max: 25 },
  { name: "Uber", category: "TRANSPORT", min: 7, max: 28 },
  { name: "Shell", category: "TRANSPORT", min: 30, max: 75 },
  { name: "Amazon", category: "SHOPPING", min: 8, max: 120 },
  { name: "John Lewis", category: "SHOPPING", min: 15, max: 150 },
  { name: "Boots", category: "SHOPPING", min: 4, max: 35 },
  { name: "Odeon Cinemas", category: "ENTERTAINMENT", min: 9, max: 30 },
  { name: "Spotify", category: "ENTERTAINMENT", min: 11, max: 11 },
];
