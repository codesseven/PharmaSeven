// PHARMA SEVEN - Complete Medical + General Store Product Categories & Quick Presets
// Covers Medicines, Cosmetics, Sanitary Pads, Balms (Zandu/Moov), Shampoos, Cold Drinks, Baby Care & FMCG

import type { PrescriptionCategory } from '../types';

export const PHARMACY_AND_GENERAL_CATEGORIES: string[] = [
  // Clinical & Medicines
  'Antibiotics',
  'Analgesics & Antipyretics',
  'Gastrointestinal',
  'Cardiovascular',
  'Diabetic Care',
  'Respiratory',
  'Vitamins & Minerals',
  'Dermatological / Skin Care',
  'Eye, Ear & Nasal Drops',
  'Ayurvedic & Herbal',
  // General Medical Store & Personal Care
  'Balm, Rubs & Pain Relief',
  'Sanitary Pads & Hygiene',
  'Cosmetics & Beauty',
  'Shampoo & Hair Care',
  'Soaps, Body Wash & Sanitizers',
  'Oral & Dental Care',
  'Baby Care & Diapers',
  // Beverages, Nutrition & General FMCG
  'Cold Drinks & Beverages',
  'Health Drinks & Nutrition',
  'Surgical & First Aid',
  'General Store & FMCG'
];

export interface ProductQuickPreset {
  id: string;
  label: string;
  icon: string;
  category: string;
  prescriptionCategory: PrescriptionCategory;
  hsnCode: string;
  gstRate: number;
  unit: string;
  placeholderName: string;
  placeholderBrand: string;
}

export const PRODUCT_QUICK_PRESETS: ProductQuickPreset[] = [
  {
    id: 'medicine',
    label: 'Medicine / Tab',
    icon: '💊',
    category: 'Antibiotics',
    prescriptionCategory: 'Schedule H',
    hsnCode: '30049099',
    gstRate: 12,
    unit: 'Strip of 10',
    placeholderName: 'e.g. Augmentin 625, Dolo 650, Pan-D',
    placeholderBrand: 'e.g. Cipla, Sun Pharma, GSK'
  },
  {
    id: 'balm',
    label: 'Balm / Zandu',
    icon: '🫙',
    category: 'Balm, Rubs & Pain Relief',
    prescriptionCategory: 'OTC',
    hsnCode: '30049011',
    gstRate: 12,
    unit: 'Jar / Bottle',
    placeholderName: 'e.g. Zandu Balm 25ml, Vicks VapoRub, Moov',
    placeholderBrand: 'e.g. Emami, Zandu, Reckitt'
  },
  {
    id: 'pads',
    label: 'Sanitary Pads',
    icon: '🩸',
    category: 'Sanitary Pads & Hygiene',
    prescriptionCategory: 'OTC',
    hsnCode: '96190010',
    gstRate: 0,
    unit: 'Pack',
    placeholderName: 'e.g. Whisper Ultra Clean XL, Stayfree Secure',
    placeholderBrand: 'e.g. P&G Whisper, Stayfree, Sofy'
  },
  {
    id: 'cosmetics',
    label: 'Cosmetics',
    icon: '🧴',
    category: 'Cosmetics & Beauty',
    prescriptionCategory: 'OTC',
    hsnCode: '33049990',
    gstRate: 18,
    unit: 'Tube / Pack',
    placeholderName: 'e.g. Nivea Soft Cream, Ponds Powder, Sunscreen',
    placeholderBrand: 'e.g. Nivea, Lakme, Himalaya, Garnier'
  },
  {
    id: 'shampoo',
    label: 'Shampoo / Hair',
    icon: '🫧',
    category: 'Shampoo & Hair Care',
    prescriptionCategory: 'OTC',
    hsnCode: '33051090',
    gstRate: 18,
    unit: 'Bottle',
    placeholderName: 'e.g. Clinic Plus 180ml, Head & Shoulders, Sachet',
    placeholderBrand: 'e.g. HUL, P&G, Indulekha, Kesh King'
  },
  {
    id: 'cold_drink',
    label: 'Cold Drinks / ORS',
    icon: '🥤',
    category: 'Cold Drinks & Beverages',
    prescriptionCategory: 'OTC',
    hsnCode: '22021010',
    gstRate: 28,
    unit: 'Bottle / Can',
    placeholderName: 'e.g. Sprite 250ml, Red Bull, ORSL Tetra, Bisleri',
    placeholderBrand: 'e.g. Coca-Cola, Red Bull, JNTL ORSL'
  },
  {
    id: 'baby',
    label: 'Baby Care',
    icon: '👶',
    category: 'Baby Care & Diapers',
    prescriptionCategory: 'OTC',
    hsnCode: '96190030',
    gstRate: 12,
    unit: 'Pack',
    placeholderName: 'e.g. Pampers Active Baby M, Johnson Baby Powder',
    placeholderBrand: 'e.g. Pampers, MamyPoko, Johnson & Johnson'
  },
  {
    id: 'surgical',
    label: 'Surgical / Aid',
    icon: '🩹',
    category: 'Surgical & First Aid',
    prescriptionCategory: 'OTC',
    hsnCode: '30059090',
    gstRate: 12,
    unit: 'Piece / Pack',
    placeholderName: 'e.g. Band-Aid Washproof, Cotton Roll, Dettol',
    placeholderBrand: 'e.g. Johnson, Romsons, Reckitt'
  },
  {
    id: 'general',
    label: 'General / FMCG',
    icon: '🛍️',
    category: 'General Store & FMCG',
    prescriptionCategory: 'OTC',
    hsnCode: '34011190',
    gstRate: 18,
    unit: 'Piece / Pack',
    placeholderName: 'e.g. Dettol Soap, Sensodyne, Tissue Box, Water',
    placeholderBrand: 'e.g. Reckitt, GSK, ITC, Dabur'
  }
];

export const COMMON_PACKAGING_UNITS: string[] = [
  'Strip of 10',
  'Strip of 15',
  'Bottle',
  'Tube',
  'Pack',
  'Piece',
  'Sachet',
  'Jar / Tub',
  'Can',
  'Box',
  'Roll',
  'Vial / Ampoule'
];
