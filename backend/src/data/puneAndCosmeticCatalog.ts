export interface CuratedCatalogSeed {
  name: string;
  genericName: string;
  brand: string;
  manufacturer: string;
  composition: string;
  category: string;
  salt: string;
  hsnCode: string;
  gstRate: number;
  mrp: number;
  prescriptionCategory: 'OTC' | 'Schedule H' | 'Schedule H1';
  dosageForm: string;
  productType: 'Standard' | 'Generic' | 'FMCG' | 'Syrup' | 'Cosmetic' | 'Beverage' | 'Surgical';
  unit: string;
}

export interface CosmeticPackMatrixGroup {
  brand: string;
  manufacturer: string;
  category: string;
  hsnCode: string;
  gstRate: number;
  dosageForm: string;
  productType: 'Cosmetic' | 'FMCG';
  variants: string[];
  packs: Array<{ label: string; mrpMultiplier: number; minMrp?: number; maxMrp?: number }>;
  baseMrp100: number;
}

// Fast-moving Regular Pune & Maharashtra Pharmacy Counter Tablets (10 Tab Strips, 15 Tab Strips & Top Brands)
export const PUNE_REGULAR_MEDICAL_ITEMS: CuratedCatalogSeed[] = [
  // Pain, Fever, Muscle Relaxants & Spasmodics (Pune Top Counter 10-Tab Regulars)
  { name: 'Zerodol-P Tablet (10 Tab)', genericName: 'Aceclofenac 100mg + Paracetamol 325mg Tablets IP', brand: 'Zerodol', manufacturer: 'Ipca Laboratories Ltd', composition: 'Aceclofenac 100mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', salt: 'Aceclofenac + Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 68.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Zerodol-TH4 Tablet (10 Tab)', genericName: 'Aceclofenac 100mg + Thiocolchicoside 4mg Tablets', brand: 'Zerodol', manufacturer: 'Ipca Laboratories Ltd', composition: 'Aceclofenac 100mg + Thiocolchicoside 4mg', category: 'Analgesics & Antipyretics', salt: 'Aceclofenac + Thiocolchicoside', hsnCode: '30049060', gstRate: 12, mrp: 224.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Zerodol-MR Tablet (10 Tab)', genericName: 'Aceclofenac 100mg + Tizanidine 2mg Tablets', brand: 'Zerodol', manufacturer: 'Ipca Laboratories Ltd', composition: 'Aceclofenac 100mg + Tizanidine 2mg', category: 'Analgesics & Antipyretics', salt: 'Aceclofenac + Tizanidine', hsnCode: '30049060', gstRate: 12, mrp: 112.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Hifenac-P Tablet (10 Tab)', genericName: 'Aceclofenac 100mg + Paracetamol 325mg Tablets', brand: 'Hifenac', manufacturer: 'Intas Pharmaceuticals Ltd', composition: 'Aceclofenac 100mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', salt: 'Aceclofenac + Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 108.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Hifenac-D Tablet (10 Tab)', genericName: 'Aceclofenac + Paracetamol + Serratiopeptidase Tablets', brand: 'Hifenac', manufacturer: 'Intas Pharmaceuticals Ltd', composition: 'Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg', category: 'Analgesics & Antipyretics', salt: 'Aceclofenac + Paracetamol + Serratiopeptidase', hsnCode: '30049060', gstRate: 12, mrp: 132.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Aldigesic-P Tablet (10 Tab)', genericName: 'Aceclofenac 100mg + Paracetamol 325mg Tablets', brand: 'Aldigesic', manufacturer: 'Alkem Laboratories Ltd', composition: 'Aceclofenac 100mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', salt: 'Aceclofenac + Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 98.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Aldigesic-SP Tablet (10 Tab)', genericName: 'Aceclofenac + Paracetamol + Serratiopeptidase Tablets', brand: 'Aldigesic', manufacturer: 'Alkem Laboratories Ltd', composition: 'Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg', category: 'Analgesics & Antipyretics', salt: 'Aceclofenac + Paracetamol + Serratiopeptidase', hsnCode: '30049060', gstRate: 12, mrp: 126.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Dolowin Plus Tablet (10 Tab)', genericName: 'Aceclofenac 100mg + Paracetamol 325mg Tablets', brand: 'Dolowin', manufacturer: 'Micro Labs Limited', composition: 'Aceclofenac 100mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', salt: 'Aceclofenac + Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 79.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Flexon Tablet (15 Tab)', genericName: 'Ibuprofen 400mg + Paracetamol 325mg Tablets IP', brand: 'Flexon', manufacturer: 'Aristo Pharmaceuticals Pvt Ltd', composition: 'Ibuprofen 400mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', salt: 'Ibuprofen + Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 28.5, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Sumo Tablet (15 Tab)', genericName: 'Nimesulide 100mg + Paracetamol 325mg Tablets', brand: 'Sumo', manufacturer: 'Alkem Laboratories Ltd', composition: 'Nimesulide 100mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', salt: 'Nimesulide + Paracetamol', hsnCode: '30049099', gstRate: 12, mrp: 124.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Nise 100mg Tablet (15 Tab)', genericName: 'Nimesulide Tablets IP 100mg', brand: 'Nise', manufacturer: "Dr. Reddy's Laboratories", composition: 'Nimesulide 100mg', category: 'Analgesics & Antipyretics', salt: 'Nimesulide', hsnCode: '30049099', gstRate: 12, mrp: 112.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Voveran SR 100 Tablet (15 Tab)', genericName: 'Diclofenac Sodium Prolonged Release 100mg', brand: 'Voveran', manufacturer: 'Novartis India / Dr Reddys', composition: 'Diclofenac Sodium 100mg SR', category: 'Analgesics & Antipyretics', salt: 'Diclofenac', hsnCode: '30049060', gstRate: 12, mrp: 158.0, prescriptionCategory: 'Schedule H', dosageForm: 'SR Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Voveran Plus Tablet (10 Tab)', genericName: 'Diclofenac 50mg + Paracetamol 325mg Tablets', brand: 'Voveran', manufacturer: 'Novartis India / Dr Reddys', composition: 'Diclofenac 50mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', salt: 'Diclofenac + Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 52.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Ultracet Tablet (15 Tab)', genericName: 'Tramadol 37.5mg + Paracetamol 325mg Tablets', brand: 'Ultracet', manufacturer: 'JNTL / Janssen India', composition: 'Tramadol 37.5mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', salt: 'Tramadol + Paracetamol', hsnCode: '30049099', gstRate: 12, mrp: 245.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Nucoxia 90mg Tablet (10 Tab)', genericName: 'Etoricoxib Tablets IP 90mg', brand: 'Nucoxia', manufacturer: 'Zydus Lifesciences Ltd', composition: 'Etoricoxib 90mg', category: 'Analgesics & Antipyretics', salt: 'Etoricoxib', hsnCode: '30049099', gstRate: 12, mrp: 215.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Nucoxia-MR Tablet (10 Tab)', genericName: 'Etoricoxib 60mg + Thiocolchicoside 4mg Tablets', brand: 'Nucoxia', manufacturer: 'Zydus Lifesciences Ltd', composition: 'Etoricoxib 60mg + Thiocolchicoside 4mg', category: 'Analgesics & Antipyretics', salt: 'Etoricoxib + Thiocolchicoside', hsnCode: '30049099', gstRate: 12, mrp: 278.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Etoshine 90mg Tablet (10 Tab)', genericName: 'Etoricoxib Tablets IP 90mg', brand: 'Etoshine', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Etoricoxib 90mg', category: 'Analgesics & Antipyretics', salt: 'Etoricoxib', hsnCode: '30049099', gstRate: 12, mrp: 198.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Myoril 4mg Capsule (10 Cap)', genericName: 'Thiocolchicoside Capsules IP 4mg', brand: 'Myoril', manufacturer: 'Sanofi India Ltd', composition: 'Thiocolchicoside 4mg', category: 'Analgesics & Antipyretics', salt: 'Thiocolchicoside', hsnCode: '30049099', gstRate: 12, mrp: 245.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '10 Cap Strip' },
  { name: 'Drotin-M Tablet (10 Tab)', genericName: 'Drotaverine 80mg + Mefenamic Acid 250mg Tablets', brand: 'Drotin-M', manufacturer: 'Walter Bushnell', composition: 'Drotaverine HCl 80mg + Mefenamic Acid 250mg', category: 'Gastrointestinal', salt: 'Drotaverine + Mefenamic Acid', hsnCode: '30049099', gstRate: 12, mrp: 158.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Drotin-DS 80mg Tablet (15 Tab)', genericName: 'Drotaverine Hydrochloride Tablets IP 80mg', brand: 'Drotin', manufacturer: 'Walter Bushnell', composition: 'Drotaverine HCl 80mg', category: 'Gastrointestinal', salt: 'Drotaverine', hsnCode: '30049099', gstRate: 12, mrp: 142.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Cyclopam Tablet (10 Tab)', genericName: 'Dicyclomine 20mg + Paracetamol 500mg Tablets', brand: 'Cyclopam', manufacturer: 'Indoco Remedies Ltd', composition: 'Dicyclomine HCl 20mg + Paracetamol 500mg', category: 'Gastrointestinal', salt: 'Dicyclomine + Paracetamol', hsnCode: '30049099', gstRate: 12, mrp: 58.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Chymoral Forte Tablet (20 Tab)', genericName: 'Trypsin Chymotrypsin Oral Anti-edema Tablets', brand: 'Chymoral', manufacturer: 'Torrent Pharmaceuticals Ltd', composition: 'Trypsin + Chymotrypsin 100,000 AU', category: 'Analgesics & Antipyretics', salt: 'Trypsin + Chymotrypsin', hsnCode: '30049099', gstRate: 12, mrp: 425.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '20 Tab Strip' },
  { name: 'P-500 Paracetamol Tablet (10 Tab)', genericName: 'Paracetamol Tablets IP 500mg', brand: 'P-500', manufacturer: 'Apex Laboratories', composition: 'Paracetamol 500mg', category: 'Analgesics & Antipyretics', salt: 'Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 11.5, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'P-650 Paracetamol Tablet (10 Tab)', genericName: 'Paracetamol Tablets IP 650mg', brand: 'P-650', manufacturer: 'Apex Laboratories', composition: 'Paracetamol 650mg', category: 'Analgesics & Antipyretics', salt: 'Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 21.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Calpol 500mg Tablet (15 Tab)', genericName: 'Paracetamol Tablets IP 500mg', brand: 'Calpol', manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd', composition: 'Paracetamol 500mg', category: 'Analgesics & Antipyretics', salt: 'Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 16.5, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Pacimol 650mg Tablet (15 Tab)', genericName: 'Paracetamol Tablets IP 650mg', brand: 'Pacimol', manufacturer: 'Ipca Laboratories Ltd', composition: 'Paracetamol 650mg', category: 'Analgesics & Antipyretics', salt: 'Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 32.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Ketorol-DT 10mg Tablet (15 Tab)', genericName: 'Ketorolac Tromethamine Dispersible Tablets', brand: 'Ketorol-DT', manufacturer: "Dr. Reddy's Laboratories", composition: 'Ketorolac Tromethamine 10mg', category: 'Analgesics & Antipyretics', salt: 'Ketorolac', hsnCode: '30049099', gstRate: 12, mrp: 138.0, prescriptionCategory: 'Schedule H', dosageForm: 'DT Tablet', productType: 'Standard', unit: '15 Tab Strip' },

  // Acidity / PPI / GI / Vomiting / Gut Flora (Pune Regular Running Strips)
  { name: 'Pan 40 Tablet (15 Tab)', genericName: 'Pantoprazole Sodium Gastro-Resistant Tablets IP 40mg', brand: 'Pan 40', manufacturer: 'Alkem Laboratories Ltd', composition: 'Pantoprazole 40mg', category: 'Gastrointestinal', salt: 'Pantoprazole', hsnCode: '30049099', gstRate: 12, mrp: 162.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Pantop 40 Tablet (15 Tab)', genericName: 'Pantoprazole Tablets IP 40mg', brand: 'Pantop', manufacturer: 'Aristo Pharmaceuticals Pvt Ltd', composition: 'Pantoprazole 40mg', category: 'Gastrointestinal', salt: 'Pantoprazole', hsnCode: '30049099', gstRate: 12, mrp: 132.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Pantop-D Capsule (10 Cap)', genericName: 'Pantoprazole 40mg + Domperidone 10mg Capsules', brand: 'Pantop-D', manufacturer: 'Aristo Pharmaceuticals Pvt Ltd', composition: 'Pantoprazole 40mg + Domperidone 10mg', category: 'Gastrointestinal', salt: 'Pantoprazole + Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 112.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '10 Cap Strip' },
  { name: 'Pantocid 40 Tablet (15 Tab)', genericName: 'Pantoprazole Sodium Tablets IP 40mg', brand: 'Pantocid', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Pantoprazole 40mg', category: 'Gastrointestinal', salt: 'Pantoprazole', hsnCode: '30049099', gstRate: 12, mrp: 166.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Pantocid-D SR Capsule (15 Cap)', genericName: 'Pantoprazole 40mg + Domperidone 30mg SR Capsules', brand: 'Pantocid-D', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Pantoprazole 40mg + Domperidone 30mg SR', category: 'Gastrointestinal', salt: 'Pantoprazole + Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 215.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '15 Cap Strip' },
  { name: 'Pantocid-L Capsule (10 Cap)', genericName: 'Pantoprazole 40mg + Levosulpiride 75mg SR', brand: 'Pantocid-L', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Pantoprazole 40mg + Levosulpiride 75mg SR', category: 'Gastrointestinal', salt: 'Pantoprazole + Levosulpiride', hsnCode: '30049099', gstRate: 12, mrp: 278.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '10 Cap Strip' },
  { name: 'Pan-L Capsule (10 Cap)', genericName: 'Pantoprazole 40mg + Levosulpiride 75mg SR', brand: 'Pan-L', manufacturer: 'Alkem Laboratories Ltd', composition: 'Pantoprazole 40mg + Levosulpiride 75mg SR', category: 'Gastrointestinal', salt: 'Pantoprazole + Levosulpiride', hsnCode: '30049099', gstRate: 12, mrp: 264.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '10 Cap Strip' },
  { name: 'Rantac 150mg Tablet (30 Tab)', genericName: 'Ranitidine Hydrochloride Tablets IP 150mg', brand: 'Rantac', manufacturer: 'J.B. Chemicals & Pharma', composition: 'Ranitidine 150mg', category: 'Gastrointestinal', salt: 'Ranitidine', hsnCode: '30049099', gstRate: 12, mrp: 44.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '30 Tab Strip' },
  { name: 'Aciloc 150mg Tablet (30 Tab)', genericName: 'Ranitidine Tablets IP 150mg', brand: 'Aciloc', manufacturer: 'Cadila Pharmaceuticals Ltd', composition: 'Ranitidine 150mg', category: 'Gastrointestinal', salt: 'Ranitidine', hsnCode: '30049099', gstRate: 12, mrp: 42.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '30 Tab Strip' },
  { name: 'Aciloc-RD 20 Tablet (10 Tab)', genericName: 'Omeprazole 20mg + Domperidone 10mg Tablets', brand: 'Aciloc-RD', manufacturer: 'Cadila Pharmaceuticals Ltd', composition: 'Omeprazole 20mg + Domperidone 10mg', category: 'Gastrointestinal', salt: 'Omeprazole + Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 54.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Razo-D Capsule (15 Cap)', genericName: 'Rabeprazole 20mg + Domperidone 30mg SR', brand: 'Razo-D', manufacturer: "Dr. Reddy's Laboratories", composition: 'Rabeprazole 20mg + Domperidone 30mg SR', category: 'Gastrointestinal', salt: 'Rabeprazole + Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 245.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '15 Cap Strip' },
  { name: 'Rablet-D Capsule (10 Cap)', genericName: 'Rabeprazole 20mg + Domperidone 30mg SR', brand: 'Rablet-D', manufacturer: 'Lupin Limited', composition: 'Rabeprazole 20mg + Domperidone 30mg SR', category: 'Gastrointestinal', salt: 'Rabeprazole + Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 198.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '10 Cap Strip' },
  { name: 'Cyra-D Capsule (10 Cap)', genericName: 'Rabeprazole 20mg + Domperidone 30mg SR', brand: 'Cyra-D', manufacturer: 'Systopic Laboratories', composition: 'Rabeprazole 20mg + Domperidone 30mg SR', category: 'Gastrointestinal', salt: 'Rabeprazole + Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 68.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '10 Cap Strip' },
  { name: 'Sompraz-D 40 Capsule (15 Cap)', genericName: 'Esomeprazole 40mg + Domperidone 30mg SR', brand: 'Sompraz', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Esomeprazole 40mg + Domperidone 30mg SR', category: 'Gastrointestinal', salt: 'Esomeprazole + Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 265.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '15 Cap Strip' },
  { name: 'Nexpro-RD 40 Capsule (15 Cap)', genericName: 'Esomeprazole 40mg + Domperidone 30mg SR', brand: 'Nexpro-RD', manufacturer: 'Torrent Pharmaceuticals Ltd', composition: 'Esomeprazole 40mg + Domperidone 30mg SR', category: 'Gastrointestinal', salt: 'Esomeprazole + Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 248.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '15 Cap Strip' },
  { name: 'Omez 20 Capsule (20 Cap)', genericName: 'Omeprazole Gastro-Resistant Capsules IP 20mg', brand: 'Omez', manufacturer: "Dr. Reddy's Laboratories", composition: 'Omeprazole 20mg', category: 'Gastrointestinal', salt: 'Omeprazole', hsnCode: '30049099', gstRate: 12, mrp: 64.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '20 Cap Strip' },
  { name: 'Omez-D Capsule (15 Cap)', genericName: 'Omeprazole 20mg + Domperidone 10mg Capsules', brand: 'Omez-D', manufacturer: "Dr. Reddy's Laboratories", composition: 'Omeprazole 20mg + Domperidone 10mg', category: 'Gastrointestinal', salt: 'Omeprazole + Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 158.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '15 Cap Strip' },
  { name: 'Emeset 4mg Tablet (10 Tab)', genericName: 'Ondansetron Tablets IP 4mg', brand: 'Emeset', manufacturer: 'Cipla Ltd', composition: 'Ondansetron 4mg', category: 'Gastrointestinal', salt: 'Ondansetron', hsnCode: '30049099', gstRate: 12, mrp: 56.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Ondem-MD 4mg Tablet (10 Tab)', genericName: 'Ondansetron Mouth Dissolving Tablets 4mg', brand: 'Ondem', manufacturer: 'Alkem Laboratories Ltd', composition: 'Ondansetron 4mg MD', category: 'Gastrointestinal', salt: 'Ondansetron', hsnCode: '30049099', gstRate: 12, mrp: 52.0, prescriptionCategory: 'Schedule H', dosageForm: 'DT Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Vomikind-MD 4mg Tablet (10 Tab)', genericName: 'Ondansetron Mouth Dissolving Tablets 4mg', brand: 'Vomikind', manufacturer: 'Mankind Pharma Ltd', composition: 'Ondansetron 4mg MD', category: 'Gastrointestinal', salt: 'Ondansetron', hsnCode: '30049099', gstRate: 12, mrp: 48.0, prescriptionCategory: 'Schedule H', dosageForm: 'DT Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Domstal 10mg Tablet (10 Tab)', genericName: 'Domperidone Tablets IP 10mg', brand: 'Domstal', manufacturer: 'Torrent Pharmaceuticals Ltd', composition: 'Domperidone 10mg', category: 'Gastrointestinal', salt: 'Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 36.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Perinorm 10mg Tablet (10 Tab)', genericName: 'Metoclopramide Tablets IP 10mg', brand: 'Perinorm', manufacturer: 'Ipca Laboratories Ltd', composition: 'Metoclopramide 10mg', category: 'Gastrointestinal', salt: 'Metoclopramide', hsnCode: '30049099', gstRate: 12, mrp: 16.5, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Norflox-TZ Tablet (10 Tab)', genericName: 'Norfloxacin 400mg + Tinidazole 600mg Tablets', brand: 'Norflox-TZ', manufacturer: 'Cipla Ltd', composition: 'Norfloxacin 400mg + Tinidazole 600mg', category: 'Antibiotics', salt: 'Norfloxacin + Tinidazole', hsnCode: '30049099', gstRate: 12, mrp: 98.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Metrogyl 400mg Tablet (15 Tab)', genericName: 'Metronidazole Tablets IP 400mg', brand: 'Metrogyl', manufacturer: 'J.B. Chemicals & Pharma', composition: 'Metronidazole 400mg', category: 'Antibiotics', salt: 'Metronidazole', hsnCode: '30049022', gstRate: 12, mrp: 24.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'O2 Tablet (10 Tab)', genericName: 'Ofloxacin 200mg + Ornidazole 500mg Tablets', brand: 'O2', manufacturer: 'Medley Pharmaceuticals (Mumbai/Pune)', composition: 'Ofloxacin 200mg + Ornidazole 500mg', category: 'Antibiotics', salt: 'Ofloxacin + Ornidazole', hsnCode: '30049099', gstRate: 12, mrp: 165.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Zenflox-OZ Tablet (10 Tab)', genericName: 'Ofloxacin 200mg + Ornidazole 500mg Tablets', brand: 'Zenflox-OZ', manufacturer: 'Mankind Pharma Ltd', composition: 'Ofloxacin 200mg + Ornidazole 500mg', category: 'Antibiotics', salt: 'Ofloxacin + Ornidazole', hsnCode: '30049099', gstRate: 12, mrp: 132.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Sporlac-DS Tablet (15 Tab)', genericName: 'Lactic Acid Bacillus 120 Million Spores', brand: 'Sporlac', manufacturer: 'Sanzyme Biologics', composition: 'Lactobacillus Sporogenes 120M Spores', category: 'Gastrointestinal', salt: 'Lactic Acid Bacillus', hsnCode: '30049099', gstRate: 12, mrp: 112.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Econorm 250mg Capsule (10 Cap)', genericName: 'Saccharomyces Boulardii Lyophilized 250mg', brand: 'Econorm', manufacturer: "Dr. Reddy's Laboratories", composition: 'Saccharomyces Boulardii 250mg', category: 'Gastrointestinal', salt: 'Saccharomyces Boulardii', hsnCode: '30049099', gstRate: 12, mrp: 245.0, prescriptionCategory: 'OTC', dosageForm: 'Capsule', productType: 'Standard', unit: '10 Cap Strip' },
  { name: 'Unienzyme Tablet (15 Tab)', genericName: 'Fungal Diastase + Papain + Activated Charcoal', brand: 'Unienzyme', manufacturer: 'Torrent Pharmaceuticals Ltd', composition: 'Fungal Diastase 100mg + Papain 60mg + Charcoal 75mg', category: 'Gastrointestinal', salt: 'Digestive Enzyme + Charcoal', hsnCode: '30049099', gstRate: 12, mrp: 79.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Dulcoflex 5mg Tablet (10 Tab)', genericName: 'Bisacodyl Gastro-Resistant Tablets IP 5mg', brand: 'Dulcoflex', manufacturer: 'Sanofi India Ltd', composition: 'Bisacodyl 5mg', category: 'Gastrointestinal', salt: 'Bisacodyl', hsnCode: '30049099', gstRate: 12, mrp: 16.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Udiliv 300mg Tablet (15 Tab)', genericName: 'Ursodeoxycholic Acid Tablets IP 300mg', brand: 'Udiliv', manufacturer: 'Abbott India Ltd', composition: 'Ursodeoxycholic Acid 300mg', category: 'Gastrointestinal', salt: 'Ursodeoxycholic Acid', hsnCode: '30049099', gstRate: 12, mrp: 615.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Liv.52 DS Tablet (60 Tab)', genericName: 'Double Strength Herbal Liver Support Tablets', brand: 'Liv.52', manufacturer: 'Himalaya Wellness Company', composition: 'Himsra + Kasani Double Strength', category: 'Ayurvedic & Herbal', salt: 'Ayurvedic Hepatoprotective', hsnCode: '30049011', gstRate: 12, mrp: 215.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '60 Tab Bottle' },

  // Pune Regular Antibiotics (10 Tab Strips)
  { name: 'Clavam 625 Tablet (10 Tab)', genericName: 'Amoxicillin 500mg + Clavulanic Acid 125mg', brand: 'Clavam', manufacturer: 'Alkem Laboratories Ltd', composition: 'Amoxicillin 500mg + Clavulanate 125mg', category: 'Antibiotics', salt: 'Amoxicillin + Clavulanate', hsnCode: '30041010', gstRate: 12, mrp: 208.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Moxikind-CV 625 Tablet (10 Tab)', genericName: 'Amoxicillin 500mg + Clavulanic Acid 125mg', brand: 'Moxikind-CV', manufacturer: 'Mankind Pharma Ltd', composition: 'Amoxicillin 500mg + Clavulanate 125mg', category: 'Antibiotics', salt: 'Amoxicillin + Clavulanate', hsnCode: '30041010', gstRate: 12, mrp: 196.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Mox 500mg Capsule (15 Cap)', genericName: 'Amoxicillin Capsules IP 500mg', brand: 'Mox', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Amoxicillin 500mg', category: 'Antibiotics', salt: 'Amoxicillin', hsnCode: '30041010', gstRate: 12, mrp: 112.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '15 Cap Strip' },
  { name: 'Taxim-O 200mg Tablet (10 Tab)', genericName: 'Cefixime Tablets IP 200mg', brand: 'Taxim-O', manufacturer: 'Alkem Laboratories Ltd', composition: 'Cefixime 200mg', category: 'Antibiotics', salt: 'Cefixime', hsnCode: '30042019', gstRate: 12, mrp: 118.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Zifi 200mg Tablet (10 Tab)', genericName: 'Cefixime Dispersible Tablets 200mg', brand: 'Zifi', manufacturer: 'FDC Limited', composition: 'Cefixime 200mg', category: 'Antibiotics', salt: 'Cefixime', hsnCode: '30042019', gstRate: 12, mrp: 114.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Mahacef 200mg Tablet (10 Tab)', genericName: 'Cefixime Tablets IP 200mg', brand: 'Mahacef', manufacturer: 'Mankind Pharma Ltd', composition: 'Cefixime 200mg', category: 'Antibiotics', salt: 'Cefixime', hsnCode: '30042019', gstRate: 12, mrp: 109.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Ceftum 500mg Tablet (10 Tab)', genericName: 'Cefuroxime Axetil Tablets IP 500mg', brand: 'Ceftum', manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd', composition: 'Cefuroxime 500mg', category: 'Antibiotics', salt: 'Cefuroxime Axetil', hsnCode: '30042019', gstRate: 12, mrp: 445.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Monocef-O 200mg Tablet (10 Tab)', genericName: 'Cefpodoxime Proxetil Tablets IP 200mg', brand: 'Monocef-O', manufacturer: 'Aristo Pharmaceuticals Pvt Ltd', composition: 'Cefpodoxime 200mg', category: 'Antibiotics', salt: 'Cefpodoxime', hsnCode: '30042019', gstRate: 12, mrp: 168.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Gudcef 200mg Tablet (10 Tab)', genericName: 'Cefpodoxime Proxetil Tablets IP 200mg', brand: 'Gudcef', manufacturer: 'Mankind Pharma Ltd', composition: 'Cefpodoxime 200mg', category: 'Antibiotics', salt: 'Cefpodoxime', hsnCode: '30042019', gstRate: 12, mrp: 165.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Azee 500mg Tablet (5 Tab)', genericName: 'Azithromycin Tablets IP 500mg', brand: 'Azee', manufacturer: 'Cipla Ltd', composition: 'Azithromycin 500mg', category: 'Antibiotics', salt: 'Azithromycin', hsnCode: '30042099', gstRate: 12, mrp: 132.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '5 Tab Strip' },
  { name: 'Ciplox 500mg Tablet (10 Tab)', genericName: 'Ciprofloxacin Hydrochloride Tablets IP 500mg', brand: 'Ciplox', manufacturer: 'Cipla Ltd', composition: 'Ciprofloxacin 500mg', category: 'Antibiotics', salt: 'Ciprofloxacin', hsnCode: '30049099', gstRate: 12, mrp: 48.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Cifran 500mg Tablet (10 Tab)', genericName: 'Ciprofloxacin Tablets IP 500mg', brand: 'Cifran', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Ciprofloxacin 500mg', category: 'Antibiotics', salt: 'Ciprofloxacin', hsnCode: '30049099', gstRate: 12, mrp: 46.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Glevo 500mg Tablet (10 Tab)', genericName: 'Levofloxacin Tablets IP 500mg', brand: 'Glevo', manufacturer: 'Glenmark Pharmaceuticals Ltd', composition: 'Levofloxacin 500mg', category: 'Antibiotics', salt: 'Levofloxacin', hsnCode: '30049099', gstRate: 12, mrp: 108.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Doxt-SL Capsule (10 Cap)', genericName: 'Doxycycline 100mg + Lactic Acid Bacillus', brand: 'Doxt-SL', manufacturer: "Dr. Reddy's Laboratories", composition: 'Doxycycline 100mg + LAB', category: 'Antibiotics', salt: 'Doxycycline + LAB', hsnCode: '30042041', gstRate: 12, mrp: 98.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '10 Cap Strip' },
  { name: 'Linid 600mg Tablet (10 Tab)', genericName: 'Linezolid Tablets IP 600mg', brand: 'Linid', manufacturer: 'Zydus Lifesciences Ltd', composition: 'Linezolid 600mg', category: 'Antibiotics', salt: 'Linezolid', hsnCode: '30049099', gstRate: 12, mrp: 398.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Zentel 400mg Tablet (1 Tab)', genericName: 'Albendazole Chewable Tablet IP 400mg', brand: 'Zentel', manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd', composition: 'Albendazole 400mg', category: 'Gastrointestinal', salt: 'Albendazole', hsnCode: '30049021', gstRate: 12, mrp: 12.5, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '1 Tab Pack' },

  // Pune Regular Allergy, Cold, ENT & Chronic Strips (10 Tab / 15 Tab)
  { name: 'Allegra 120mg Tablet (10 Tab)', genericName: 'Fexofenadine Hydrochloride Tablets IP 120mg', brand: 'Allegra', manufacturer: 'Sanofi India Ltd', composition: 'Fexofenadine 120mg', category: 'Respiratory', salt: 'Fexofenadine', hsnCode: '30049099', gstRate: 12, mrp: 224.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Allegra 180mg Tablet (10 Tab)', genericName: 'Fexofenadine Hydrochloride Tablets IP 180mg', brand: 'Allegra', manufacturer: 'Sanofi India Ltd', composition: 'Fexofenadine 180mg', category: 'Respiratory', salt: 'Fexofenadine', hsnCode: '30049099', gstRate: 12, mrp: 265.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Montek-LC Tablet (10 Tab)', genericName: 'Montelukast 10mg + Levocetirizine 5mg Tablets', brand: 'Montek-LC', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Montelukast 10mg + Levocetirizine 5mg', category: 'Respiratory', salt: 'Montelukast + Levocetirizine', hsnCode: '30049099', gstRate: 12, mrp: 228.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Telekast-L Tablet (10 Tab)', genericName: 'Montelukast 10mg + Levocetirizine 5mg Tablets', brand: 'Telekast-L', manufacturer: 'Lupin Limited', composition: 'Montelukast 10mg + Levocetirizine 5mg', category: 'Respiratory', salt: 'Montelukast + Levocetirizine', hsnCode: '30049099', gstRate: 12, mrp: 215.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Okacet 10mg Tablet (10 Tab)', genericName: 'Cetirizine Hydrochloride Tablets IP 10mg', brand: 'Okacet', manufacturer: 'Cipla Ltd', composition: 'Cetirizine 10mg', category: 'Respiratory', salt: 'Cetirizine', hsnCode: '30049099', gstRate: 12, mrp: 22.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Cetzine 10mg Tablet (15 Tab)', genericName: 'Cetirizine Hydrochloride Tablets IP 10mg', brand: 'Cetzine', manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd', composition: 'Cetirizine 10mg', category: 'Respiratory', salt: 'Cetirizine', hsnCode: '30049099', gstRate: 12, mrp: 32.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: '1-AL 5mg Tablet (10 Tab)', genericName: 'Levocetirizine Dihydrochloride Tablets 5mg', brand: '1-AL', manufacturer: 'FDC Limited', composition: 'Levocetirizine 5mg', category: 'Respiratory', salt: 'Levocetirizine', hsnCode: '30049099', gstRate: 12, mrp: 39.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Wikoryl Tablet (10 Tab)', genericName: 'Paracetamol 500mg + Phenylephrine 10mg + CPM 2mg', brand: 'Wikoryl', manufacturer: 'Alembic Pharmaceuticals Ltd', composition: 'Paracetamol + Phenylephrine + CPM', category: 'Respiratory', salt: 'Anti-Cold Combination', hsnCode: '30049099', gstRate: 12, mrp: 68.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Cheston Cold Tablet (10 Tab)', genericName: 'Cetirizine 5mg + Phenylephrine 10mg + Paracetamol 325mg', brand: 'Cheston Cold', manufacturer: 'Cipla Ltd', composition: 'Cetirizine + Phenylephrine + Paracetamol', category: 'Respiratory', salt: 'Cold & Flu Relief', hsnCode: '30049099', gstRate: 12, mrp: 58.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Solvin Cold Tablet (10 Tab)', genericName: 'Paracetamol + Phenylephrine + CPM Tablets', brand: 'Solvin Cold', manufacturer: 'Ipca Laboratories Ltd', composition: 'Paracetamol 500mg + Phenylephrine 10mg + CPM 2mg', category: 'Respiratory', salt: 'Anti-Cold Relief', hsnCode: '30049099', gstRate: 12, mrp: 62.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Febrex Plus Tablet (15 Tab)', genericName: 'Paracetamol + Phenylephrine + CPM Tablets', brand: 'Febrex Plus', manufacturer: 'Indoco Remedies Ltd', composition: 'Paracetamol 500mg + Phenylephrine 10mg + CPM 2mg', category: 'Respiratory', salt: 'Anti-Cold Relief', hsnCode: '30049099', gstRate: 12, mrp: 72.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Omnacortil 10mg Tablet (10 Tab)', genericName: 'Prednisolone Tablets IP 10mg', brand: 'Omnacortil', manufacturer: 'Macleods Pharmaceuticals Ltd', composition: 'Prednisolone 10mg', category: 'Respiratory', salt: 'Prednisolone', hsnCode: '30043200', gstRate: 12, mrp: 15.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Wysolone 10mg Tablet (15 Tab)', genericName: 'Prednisolone Tablets IP 10mg', brand: 'Wysolone', manufacturer: 'Pfizer India Ltd', composition: 'Prednisolone 10mg', category: 'Respiratory', salt: 'Prednisolone', hsnCode: '30043200', gstRate: 12, mrp: 24.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Defcort 6mg Tablet (10 Tab)', genericName: 'Deflazacort Tablets 6mg', brand: 'Defcort', manufacturer: 'Macleods Pharmaceuticals Ltd', composition: 'Deflazacort 6mg', category: 'Respiratory', salt: 'Deflazacort', hsnCode: '30043990', gstRate: 12, mrp: 145.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Vertin 16mg Tablet (15 Tab)', genericName: 'Betahistine Dihydrochloride Tablets IP 16mg', brand: 'Vertin', manufacturer: 'Abbott India Ltd', composition: 'Betahistine 16mg', category: 'Respiratory', salt: 'Betahistine', hsnCode: '30049099', gstRate: 12, mrp: 315.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },

  // Pune Regular Chronic Cardiac, Diabetes, Thyroid, Neuro & Vitamins
  { name: 'Telma-H Tablet (15 Tab)', genericName: 'Telmisartan 40mg + Hydrochlorothiazide 12.5mg', brand: 'Telma-H', manufacturer: 'Glenmark Pharmaceuticals Ltd', composition: 'Telmisartan 40mg + HCTZ 12.5mg', category: 'Cardiovascular', salt: 'Telmisartan + HCTZ', hsnCode: '30049099', gstRate: 12, mrp: 278.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Telma-AM Tablet (15 Tab)', genericName: 'Telmisartan 40mg + Amlodipine 5mg Tablets', brand: 'Telma-AM', manufacturer: 'Glenmark Pharmaceuticals Ltd', composition: 'Telmisartan 40mg + Amlodipine 5mg', category: 'Cardiovascular', salt: 'Telmisartan + Amlodipine', hsnCode: '30049099', gstRate: 12, mrp: 295.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Amlokind-AT Tablet (15 Tab)', genericName: 'Amlodipine 5mg + Atenolol 50mg Tablets', brand: 'Amlokind-AT', manufacturer: 'Mankind Pharma Ltd', composition: 'Amlodipine 5mg + Atenolol 50mg', category: 'Cardiovascular', salt: 'Amlodipine + Atenolol', hsnCode: '30049099', gstRate: 12, mrp: 48.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Stamlo 5mg Tablet (15 Tab)', genericName: 'Amlodipine Besylate Tablets IP 5mg', brand: 'Stamlo', manufacturer: "Dr. Reddy's Laboratories", composition: 'Amlodipine 5mg', category: 'Cardiovascular', salt: 'Amlodipine', hsnCode: '30049099', gstRate: 12, mrp: 68.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Metolar XR 25mg Tablet (15 Tab)', genericName: 'Metoprolol Succinate Extended Release 25mg', brand: 'Metolar XR', manufacturer: 'Cipla Ltd', composition: 'Metoprolol ER 25mg', category: 'Cardiovascular', salt: 'Metoprolol Succinate', hsnCode: '30049099', gstRate: 12, mrp: 108.0, prescriptionCategory: 'Schedule H', dosageForm: 'SR Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Concor 5mg Tablet (10 Tab)', genericName: 'Bisoprolol Fumarate Tablets 5mg', brand: 'Concor', manufacturer: 'Merck / Procter & Gamble', composition: 'Bisoprolol 5mg', category: 'Cardiovascular', salt: 'Bisoprolol', hsnCode: '30049099', gstRate: 12, mrp: 128.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Ecosprin 75mg Tablet (14 Tab)', genericName: 'Aspirin Gastro-Resistant Tablets IP 75mg', brand: 'Ecosprin', manufacturer: 'USV Private Limited', composition: 'Aspirin 75mg', category: 'Cardiovascular', salt: 'Aspirin', hsnCode: '30049060', gstRate: 12, mrp: 5.5, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '14 Tab Strip' },
  { name: 'Ecosprin AV 75 Capsule (15 Cap)', genericName: 'Atorvastatin 10mg + Aspirin 75mg Capsules', brand: 'Ecosprin AV', manufacturer: 'USV Private Limited', composition: 'Atorvastatin 10mg + Aspirin 75mg', category: 'Cardiovascular', salt: 'Atorvastatin + Aspirin', hsnCode: '30049099', gstRate: 12, mrp: 72.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '15 Cap Strip' },
  { name: 'Clopilet A 75 Capsule (15 Cap)', genericName: 'Aspirin 75mg + Clopidogrel 75mg Capsules', brand: 'Clopilet A', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Aspirin 75mg + Clopidogrel 75mg', category: 'Cardiovascular', salt: 'Aspirin + Clopidogrel', hsnCode: '30049099', gstRate: 12, mrp: 98.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '15 Cap Strip' },
  { name: 'Atorva 10mg Tablet (15 Tab)', genericName: 'Atorvastatin Calcium Tablets IP 10mg', brand: 'Atorva', manufacturer: 'Zydus Lifesciences Ltd', composition: 'Atorvastatin 10mg', category: 'Cardiovascular', salt: 'Atorvastatin', hsnCode: '30049099', gstRate: 12, mrp: 98.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Rosuvas 10mg Tablet (15 Tab)', genericName: 'Rosuvastatin Tablets IP 10mg', brand: 'Rosuvas', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Rosuvastatin 10mg', category: 'Cardiovascular', salt: 'Rosuvastatin', hsnCode: '30049099', gstRate: 12, mrp: 245.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Glycomet 500 SR Tablet (20 Tab)', genericName: 'Metformin Hydrochloride Sustained Release 500mg', brand: 'Glycomet', manufacturer: 'USV Private Limited', composition: 'Metformin 500mg SR', category: 'Diabetic Care', salt: 'Metformin SR', hsnCode: '30049099', gstRate: 5, mrp: 44.0, prescriptionCategory: 'Schedule H', dosageForm: 'SR Tablet', productType: 'Standard', unit: '20 Tab Strip' },
  { name: 'Glycomet-GP 1 Tablet (15 Tab)', genericName: 'Glimepiride 1mg + Metformin 500mg SR Tablets', brand: 'Glycomet-GP', manufacturer: 'USV Private Limited', composition: 'Glimepiride 1mg + Metformin 500mg SR', category: 'Diabetic Care', salt: 'Glimepiride + Metformin', hsnCode: '30049099', gstRate: 5, mrp: 158.0, prescriptionCategory: 'Schedule H', dosageForm: 'SR Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Galvus Met 50/500 Tablet (15 Tab)', genericName: 'Vildagliptin 50mg + Metformin 500mg Tablets', brand: 'Galvus Met', manufacturer: 'Novartis India / Dr Reddys', composition: 'Vildagliptin 50mg + Metformin 500mg', category: 'Diabetic Care', salt: 'Vildagliptin + Metformin', hsnCode: '30049099', gstRate: 12, mrp: 295.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Udapa 10mg Tablet (10 Tab)', genericName: 'Dapagliflozin Tablets 10mg', brand: 'Udapa', manufacturer: 'USV Private Limited', composition: 'Dapagliflozin 10mg', category: 'Diabetic Care', salt: 'Dapagliflozin', hsnCode: '30049099', gstRate: 12, mrp: 165.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Thyronorm 50mcg Tablet (100 Tab)', genericName: 'Levothyroxine Sodium Tablets IP 50mcg', brand: 'Thyronorm', manufacturer: 'Abbott India Ltd', composition: 'Levothyroxine 50mcg', category: 'Diabetic Care', salt: 'Levothyroxine', hsnCode: '30043990', gstRate: 5, mrp: 148.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '100 Tab Bottle' },
  { name: 'Thyronorm 100mcg Tablet (100 Tab)', genericName: 'Levothyroxine Sodium Tablets IP 100mcg', brand: 'Thyronorm', manufacturer: 'Abbott India Ltd', composition: 'Levothyroxine 100mcg', category: 'Diabetic Care', salt: 'Levothyroxine', hsnCode: '30043990', gstRate: 5, mrp: 168.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '100 Tab Bottle' },
  { name: 'Uprise-D3 60K Capsule (8 Cap)', genericName: 'Cholecalciferol 60000 IU Softgel Capsules', brand: 'Uprise-D3', manufacturer: 'Alkem Laboratories Ltd', composition: 'Vitamin D3 60,000 IU', category: 'Vitamins & Minerals', salt: 'Cholecalciferol', hsnCode: '30045090', gstRate: 12, mrp: 295.0, prescriptionCategory: 'OTC', dosageForm: 'Capsule', productType: 'Standard', unit: '8 Cap Strip' },
  { name: 'Supradyn Daily Multivitamin Tablet (15 Tab)', genericName: 'Multi-Vitamin + Minerals + Trace Elements Tablets', brand: 'Supradyn', manufacturer: 'Bayer Pharmaceuticals', composition: '12 Vitamins + 5 Minerals + Biotin', category: 'Vitamins & Minerals', salt: 'Multivitamin + Biotin', hsnCode: '30045090', gstRate: 18, mrp: 62.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },
  { name: 'Revital H Capsule (10 Cap)', genericName: 'Daily Ginseng + Multivitamins + Zinc Capsules', brand: 'Revital', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Ginseng + Vitamins + Minerals', category: 'Vitamins & Minerals', salt: 'Ginseng + Multivitamin', hsnCode: '30045090', gstRate: 18, mrp: 115.0, prescriptionCategory: 'OTC', dosageForm: 'Capsule', productType: 'Standard', unit: '10 Cap Strip' },
  { name: 'Orofer-XT Tablet (10 Tab)', genericName: 'Ferrous Ascorbate 100mg + Folic Acid 1.5mg', brand: 'Orofer-XT', manufacturer: 'Emcure Pharmaceuticals Ltd (Pune)', composition: 'Elemental Iron 100mg + Folic Acid 1.5mg', category: 'Vitamins & Minerals', salt: 'Ferrous Ascorbate + Folic Acid', hsnCode: '30049099', gstRate: 12, mrp: 175.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Pregabid-M 75 Capsule (15 Cap)', genericName: 'Pregabalin 75mg + Methylcobalamin 750mcg', brand: 'Pregabid-M', manufacturer: 'Intas Pharmaceuticals Ltd', composition: 'Pregabalin 75mg + Methylcobalamin 750mcg', category: 'Vitamins & Minerals', salt: 'Pregabalin + Methylcobalamin', hsnCode: '30049099', gstRate: 12, mrp: 295.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: '15 Cap Strip' },
  { name: 'Nexito 10mg Tablet (10 Tab)', genericName: 'Escitalopram Oxalate Tablets IP 10mg', brand: 'Nexito', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Escitalopram 10mg', category: 'Cardiovascular', salt: 'Escitalopram', hsnCode: '30049099', gstRate: 12, mrp: 112.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Zolfresh 10mg Tablet (10 Tab)', genericName: 'Zolpidem Tartrate Tablets IP 10mg', brand: 'Zolfresh', manufacturer: 'Abbott India Ltd', composition: 'Zolpidem 10mg', category: 'Cardiovascular', salt: 'Zolpidem', hsnCode: '30049099', gstRate: 12, mrp: 138.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Strocit 500mg Tablet (10 Tab)', genericName: 'Citicoline Sodium Tablets 500mg', brand: 'Strocit', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Citicoline 500mg', category: 'Cardiovascular', salt: 'Citicoline', hsnCode: '30049099', gstRate: 12, mrp: 685.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Levera 500mg Tablet (10 Tab)', genericName: 'Levetiracetam Tablets IP 500mg', brand: 'Levera', manufacturer: 'Intas Pharmaceuticals Ltd', composition: 'Levetiracetam 500mg', category: 'Cardiovascular', salt: 'Levetiracetam', hsnCode: '30049099', gstRate: 12, mrp: 162.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '10 Tab Strip' },
  { name: 'Urimax-D Tablet (15 Tab)', genericName: 'Tamsulosin 0.4mg + Dutasteride 0.5mg', brand: 'Urimax-D', manufacturer: 'Cipla Ltd', composition: 'Tamsulosin 0.4mg + Dutasteride 0.5mg', category: 'Cardiovascular', salt: 'Tamsulosin + Dutasteride', hsnCode: '30049099', gstRate: 12, mrp: 398.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: '15 Tab Strip' },

  // Pune & Maharashtra Signature Ayurvedic + Dermal Creams + Inhalers + Drops
  { name: 'Kailas Jeevan Ayurvedic Multi-Purpose Cream 20g', genericName: 'Pune Ayurvedic Cooling & Healing Cream', brand: 'Kailas Jeevan', manufacturer: 'Ayurvedic Sumshodhanalaya Pune', composition: 'Coconut Oil + Sandalwood + Camphor + Shankhjira', category: 'Ayurvedic & Herbal', salt: 'Kailas Jeevan Ayurvedic', hsnCode: '30049011', gstRate: 12, mrp: 55.0, prescriptionCategory: 'OTC', dosageForm: 'Cream', productType: 'Standard', unit: '20g Tube' },
  { name: 'Kailas Jeevan Ayurvedic Multi-Purpose Cream 60g', genericName: 'Pune Ayurvedic Cooling & Healing Cream', brand: 'Kailas Jeevan', manufacturer: 'Ayurvedic Sumshodhanalaya Pune', composition: 'Coconut Oil + Sandalwood + Camphor + Shankhjira', category: 'Ayurvedic & Herbal', salt: 'Kailas Jeevan Ayurvedic', hsnCode: '30049011', gstRate: 12, mrp: 135.0, prescriptionCategory: 'OTC', dosageForm: 'Cream', productType: 'Standard', unit: '60g Jar' },
  { name: 'Kailas Jeevan Ayurvedic Multi-Purpose Cream 120g', genericName: 'Pune Ayurvedic Cooling & Healing Family Jar', brand: 'Kailas Jeevan', manufacturer: 'Ayurvedic Sumshodhanalaya Pune', composition: 'Coconut Oil + Sandalwood + Camphor + Shankhjira', category: 'Ayurvedic & Herbal', salt: 'Kailas Jeevan Ayurvedic', hsnCode: '30049011', gstRate: 12, mrp: 245.0, prescriptionCategory: 'OTC', dosageForm: 'Cream', productType: 'Standard', unit: '120g Family Jar' },
  { name: 'Sandu Shatavari Kalpa Granules 200g', genericName: 'Maharashtra Traditional Shatavari Lactation Tonic', brand: 'Sandu', manufacturer: 'Sandu Pharmaceuticals Ltd', composition: 'Shatavari Root + Elaichi Granules', category: 'Ayurvedic & Herbal', salt: 'Shatavari Kalpa', hsnCode: '30049011', gstRate: 12, mrp: 240.0, prescriptionCategory: 'OTC', dosageForm: 'Granules', productType: 'Standard', unit: '200g Jar' },
  { name: 'Sandu Shatavari Kalpa Granules 400g', genericName: 'Maharashtra Traditional Shatavari Tonic Big Pack', brand: 'Sandu', manufacturer: 'Sandu Pharmaceuticals Ltd', composition: 'Shatavari Root + Elaichi Granules', category: 'Ayurvedic & Herbal', salt: 'Shatavari Kalpa', hsnCode: '30049011', gstRate: 12, mrp: 455.0, prescriptionCategory: 'OTC', dosageForm: 'Granules', productType: 'Standard', unit: '400g Jar' },
  { name: 'Dhootapapeshwar Mahasudarshan Kadha 450ml', genericName: 'Maharashtra Ayurvedic Fever & Immunity Kadha', brand: 'Dhootapapeshwar', manufacturer: 'Shree Dhootapapeshwar Ltd (Panvel/Pune)', composition: 'Kiratatikta + Guduchi + Triphala Kadha', category: 'Ayurvedic & Herbal', salt: 'Mahasudarshan Kwath', hsnCode: '30049011', gstRate: 12, mrp: 215.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '450ml Bottle' },
  { name: 'Dhootapapeshwar Kumaryasava 450ml', genericName: 'Ayurvedic Aloevera Liver & Digestion Asava', brand: 'Dhootapapeshwar', manufacturer: 'Shree Dhootapapeshwar Ltd', composition: 'Kumari + Triphala + Loha Bhasma', category: 'Ayurvedic & Herbal', salt: 'Kumaryasava', hsnCode: '30049011', gstRate: 12, mrp: 220.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '450ml Bottle' },
  { name: 'Kayam Churna Laxative 100g', genericName: 'Senna + Ajwain + Black Salt Constipation Churna', brand: 'Kayam', manufacturer: 'Sheth Brothers', composition: 'Senna Leaves + Kala Namak + Nishoth', category: 'Ayurvedic & Herbal', salt: 'Herbal Laxative Churna', hsnCode: '30049011', gstRate: 12, mrp: 115.0, prescriptionCategory: 'OTC', dosageForm: 'Powder', productType: 'Standard', unit: '100g Jar' },
  { name: 'Kayam Tablet (30 Tab)', genericName: 'Ayurvedic Chronic Constipation Relief Tablets', brand: 'Kayam', manufacturer: 'Sheth Brothers', composition: 'Senna + Triphala + Ajwain Tablet', category: 'Ayurvedic & Herbal', salt: 'Herbal Laxative Tablet', hsnCode: '30049011', gstRate: 12, mrp: 125.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: '30 Tab Jar' },
  { name: 'Candid-B Cream 15g', genericName: 'Clotrimazole 1% + Beclomethasone Skin Cream', brand: 'Candid-B', manufacturer: 'Glenmark Pharmaceuticals Ltd', composition: 'Clotrimazole 1% w/w + Beclomethasone 0.025%', category: 'Dermatological / Skin Care', salt: 'Clotrimazole + Beclomethasone', hsnCode: '30049099', gstRate: 12, mrp: 148.0, prescriptionCategory: 'Schedule H', dosageForm: 'Cream', productType: 'Standard', unit: '15g Tube' },
  { name: 'Candid Dusting Powder 120g', genericName: 'Clotrimazole Absorbent Antifungal Powder', brand: 'Candid', manufacturer: 'Glenmark Pharmaceuticals Ltd', composition: 'Clotrimazole IP 1% w/w', category: 'Dermatological / Skin Care', salt: 'Clotrimazole Powder', hsnCode: '30049099', gstRate: 12, mrp: 162.0, prescriptionCategory: 'OTC', dosageForm: 'Powder', productType: 'Standard', unit: '120g Bottle' },
  { name: 'Quadriderm RF Cream 10g', genericName: 'Beclomethasone + Neomycin + Clotrimazole Cream', brand: 'Quadriderm', manufacturer: 'MSD / Fulford India', composition: 'Beclomethasone + Neomycin + Clotrimazole', category: 'Dermatological / Skin Care', salt: 'Triple Action Cream', hsnCode: '30049099', gstRate: 12, mrp: 145.0, prescriptionCategory: 'Schedule H', dosageForm: 'Cream', productType: 'Standard', unit: '10g Tube' },
  { name: 'Betnovate-N Skin Cream 20g', genericName: 'Betamethasone + Neomycin Skin Cream', brand: 'Betnovate-N', manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd', composition: 'Betamethasone Valerate 0.1% + Neomycin 0.5%', category: 'Dermatological / Skin Care', salt: 'Betamethasone + Neomycin', hsnCode: '30043200', gstRate: 12, mrp: 68.0, prescriptionCategory: 'Schedule H', dosageForm: 'Cream', productType: 'Standard', unit: '20g Tube' },
  { name: 'Soframycin Skin Cream 30g', genericName: 'Framycetin Sulphate Skin Cream 1% w/w', brand: 'Soframycin', manufacturer: 'Encube Ethicals / Sanofi', composition: 'Framycetin 1% w/w', category: 'Dermatological / Skin Care', salt: 'Framycetin', hsnCode: '30042099', gstRate: 12, mrp: 58.0, prescriptionCategory: 'OTC', dosageForm: 'Cream', productType: 'Standard', unit: '30g Tube' },
  { name: 'T-Bact 2% Mupirocin Ointment 5g', genericName: 'Mupirocin Ointment IP 2% w/w', brand: 'T-Bact', manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd', composition: 'Mupirocin 2% w/w', category: 'Dermatological / Skin Care', salt: 'Mupirocin', hsnCode: '30042099', gstRate: 12, mrp: 138.0, prescriptionCategory: 'Schedule H', dosageForm: 'Ointment', productType: 'Standard', unit: '5g Tube' },
  { name: 'Foracort 200 Inhaler', genericName: 'Formoterol Fumarate 6mcg + Budesonide 200mcg Inhaler', brand: 'Foracort', manufacturer: 'Cipla Ltd', composition: 'Formoterol 6mcg + Budesonide 200mcg (120 MDI)', category: 'Respiratory', salt: 'Formoterol + Budesonide', hsnCode: '30043200', gstRate: 12, mrp: 398.0, prescriptionCategory: 'Schedule H', dosageForm: 'Inhaler', productType: 'Standard', unit: '120 MDI Inhaler' },
  { name: 'Otrivin Oxy Fast Relief Adult Nasal Spray 10ml', genericName: 'Oxymetazoline HCl 0.05% Nasal Solution', brand: 'Otrivin', manufacturer: 'Haleon / GSK Consumer', composition: 'Oxymetazoline 0.05% w/v', category: 'Respiratory', salt: 'Oxymetazoline Nasal', hsnCode: '30049099', gstRate: 12, mrp: 99.0, prescriptionCategory: 'OTC', dosageForm: 'Nasal Spray', productType: 'Standard', unit: '10ml Bottle' }
];

// ALL Shampoo & Hair Care Brands — Small Sachets to Family / Salon Jumbo Bottles
export const SHAMPOO_AND_HAIR_CARE_GROUPS: CosmeticPackMatrixGroup[] = [
  {
    brand: 'Clinic Plus',
    manufacturer: 'Hindustan Unilever Ltd',
    category: 'Shampoo & Hair Care',
    hsnCode: '33051090',
    gstRate: 18,
    dosageForm: 'Shampoo',
    productType: 'Cosmetic',
    variants: ['Strong & Long Health Shampoo', 'Egg Protein Anti-Hairfall Shampoo', 'Naturally Strong Shikakai & Amla Shampoo'],
    packs: [
      { label: '6ml Sachet', mrpMultiplier: 0.025, minMrp: 2, maxMrp: 2 },
      { label: '80ml Small Bottle', mrpMultiplier: 0.65 },
      { label: '175ml Medium Bottle', mrpMultiplier: 1.4 },
      { label: '340ml Big Bottle', mrpMultiplier: 2.5 },
      { label: '650ml Family Pump', mrpMultiplier: 4.3 },
      { label: '1000ml (1L) Jumbo Pump', mrpMultiplier: 6.2 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Head & Shoulders',
    manufacturer: 'Procter & Gamble India',
    category: 'Shampoo & Hair Care',
    hsnCode: '33051090',
    gstRate: 18,
    dosageForm: 'Shampoo',
    productType: 'Cosmetic',
    variants: ['Cool Menthol Anti-Dandruff Shampoo', 'Smooth & Silky Shampoo', 'Anti-Hairfall Shampoo', 'Lemon Fresh Anti-Dandruff Shampoo', 'Neem Charcoal Detox Shampoo'],
    packs: [
      { label: '5ml Sachet', mrpMultiplier: 0.03, minMrp: 3, maxMrp: 3 },
      { label: '72ml Small Bottle', mrpMultiplier: 0.9 },
      { label: '180ml Medium Bottle', mrpMultiplier: 2.15 },
      { label: '340ml Big Bottle', mrpMultiplier: 3.9 },
      { label: '650ml Family Pump', mrpMultiplier: 6.8 },
      { label: '1000ml (1L) Jumbo Pump', mrpMultiplier: 9.5 }
    ],
    baseMrp100: 105
  },
  {
    brand: 'Sunsilk',
    manufacturer: 'Hindustan Unilever Ltd',
    category: 'Shampoo & Hair Care',
    hsnCode: '33051090',
    gstRate: 18,
    dosageForm: 'Shampoo',
    productType: 'Cosmetic',
    variants: ['Stunning Black Shine Shampoo', 'Lusciously Thick & Long Shampoo', 'Nourishing Soft & Smooth Shampoo', 'Coconut Water & Aloe Volume Shampoo'],
    packs: [
      { label: '5.5ml Sachet', mrpMultiplier: 0.02, minMrp: 2, maxMrp: 2 },
      { label: '80ml Small Bottle', mrpMultiplier: 0.78 },
      { label: '180ml Medium Bottle', mrpMultiplier: 1.75 },
      { label: '340ml Big Bottle', mrpMultiplier: 3.1 },
      { label: '650ml Family Pump', mrpMultiplier: 5.5 },
      { label: '1000ml (1L) Jumbo Bottle', mrpMultiplier: 7.6 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Dove Hair',
    manufacturer: 'Hindustan Unilever Ltd',
    category: 'Shampoo & Hair Care',
    hsnCode: '33051090',
    gstRate: 18,
    dosageForm: 'Shampoo',
    productType: 'Cosmetic',
    variants: ['Intense Repair Shampoo', 'Hair Fall Rescue Shampoo', 'Daily Shine Shampoo', 'Dryness Care Shampoo', 'Dandruff Clean & Fresh Shampoo'],
    packs: [
      { label: '6ml Sachet', mrpMultiplier: 0.03, minMrp: 3, maxMrp: 3 },
      { label: '80ml Small Bottle', mrpMultiplier: 0.85 },
      { label: '180ml Medium Bottle', mrpMultiplier: 1.95 },
      { label: '340ml Big Bottle', mrpMultiplier: 3.65 },
      { label: '650ml Family Pump', mrpMultiplier: 6.4 },
      { label: '1000ml (1L) Jumbo Pump', mrpMultiplier: 9.2 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Pantene',
    manufacturer: 'Procter & Gamble India',
    category: 'Shampoo & Hair Care',
    hsnCode: '33051090',
    gstRate: 18,
    dosageForm: 'Shampoo',
    productType: 'Cosmetic',
    variants: ['Hair Fall Control Shampoo', 'Silky Smooth Care Shampoo', 'Lively Clean Shampoo', 'Advanced Hairfall Solution Conditioning Shampoo'],
    packs: [
      { label: '6ml Sachet', mrpMultiplier: 0.03, minMrp: 3, maxMrp: 3 },
      { label: '90ml Small Bottle', mrpMultiplier: 0.9 },
      { label: '180ml Medium Bottle', mrpMultiplier: 1.85 },
      { label: '340ml Big Bottle', mrpMultiplier: 3.55 },
      { label: '650ml Family Pump', mrpMultiplier: 6.2 },
      { label: '1000ml (1L) Jumbo Bottle', mrpMultiplier: 8.8 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Tresemme',
    manufacturer: 'Hindustan Unilever Ltd',
    category: 'Shampoo & Hair Care',
    hsnCode: '33051090',
    gstRate: 18,
    dosageForm: 'Shampoo',
    productType: 'Cosmetic',
    variants: ['Keratin Smooth Shampoo', 'Hair Fall Defense Shampoo', 'Silk Press Botanique Shampoo', 'Pro Pure Damage Recovery Shampoo'],
    packs: [
      { label: '6ml Sachet', mrpMultiplier: 0.05, minMrp: 5, maxMrp: 5 },
      { label: '85ml Small Bottle', mrpMultiplier: 1.15 },
      { label: '185ml Medium Bottle', mrpMultiplier: 2.35 },
      { label: '340ml Big Bottle', mrpMultiplier: 4.1 },
      { label: '580ml Salon Bottle', mrpMultiplier: 6.6 },
      { label: '1000ml (1L) Jumbo Pump', mrpMultiplier: 10.5 }
    ],
    baseMrp100: 100
  },
  {
    brand: "L'Oreal Paris",
    manufacturer: "L'Oreal India Pvt Ltd",
    category: 'Shampoo & Hair Care',
    hsnCode: '33051090',
    gstRate: 18,
    dosageForm: 'Shampoo',
    productType: 'Cosmetic',
    variants: ['Total Repair 5 Shampoo', 'Hyaluron Moisture 72H Filling Shampoo', 'Fall Resist 3X Anti-Hairfall Shampoo', 'Dream Lengths Restoring Shampoo'],
    packs: [
      { label: '6ml Sachet', mrpMultiplier: 0.05, minMrp: 5, maxMrp: 5 },
      { label: '82.5ml Small Bottle', mrpMultiplier: 1.25 },
      { label: '180ml Medium Bottle', mrpMultiplier: 2.49 },
      { label: '340ml Big Bottle', mrpMultiplier: 4.39 },
      { label: '650ml Family Pump', mrpMultiplier: 7.49 },
      { label: '1000ml (1L) Jumbo Pump', mrpMultiplier: 10.99 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Chik / Vatika / Meera / Nyle',
    manufacturer: 'CavinKare / Dabur India',
    category: 'Shampoo & Hair Care',
    hsnCode: '33051090',
    gstRate: 18,
    dosageForm: 'Shampoo',
    productType: 'Cosmetic',
    variants: ['Chik Egg White Thick & Long Shampoo', 'Chik Black Shine Shampoo', 'Vatika Health Henna & Amla Shampoo', 'Vatika Black Shine Olive Shampoo', 'Meera Hairfall Care Shikakai & Badam Shampoo', 'Nyle Anti-Hairfall Natural Shampoo'],
    packs: [
      { label: '5ml Sachet', mrpMultiplier: 0.02, minMrp: 2, maxMrp: 2 },
      { label: '80ml Small Bottle', mrpMultiplier: 0.58 },
      { label: '180ml Medium Bottle', mrpMultiplier: 1.25 },
      { label: '340ml Big Bottle', mrpMultiplier: 2.15 },
      { label: '650ml Family Pump', mrpMultiplier: 3.65 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Mamaearth / Indulekha / Kesh King',
    manufacturer: 'Honasa / HUL / Emami Ltd',
    category: 'Shampoo & Hair Care',
    hsnCode: '33051090',
    gstRate: 18,
    dosageForm: 'Shampoo',
    productType: 'Cosmetic',
    variants: ['Mamaearth Onion Anti-Hairfall Shampoo', 'Mamaearth Rosemary Anti-Hairfall Shampoo', 'Mamaearth Tea Tree Dandruff Shampoo', 'Indulekha Bringha Hair Fall Ayurvedic Shampoo', 'Kesh King Ayurvedic Anti-Hairfall Shampoo', 'Kesh King Onion & Bhringraj Shampoo'],
    packs: [
      { label: '5ml Sachet', mrpMultiplier: 0.05, minMrp: 5, maxMrp: 5 },
      { label: '100ml Small Bottle', mrpMultiplier: 1.75 },
      { label: '250ml Medium Bottle', mrpMultiplier: 3.49 },
      { label: '400ml Big Bottle', mrpMultiplier: 5.2 },
      { label: '600ml Jumbo Pump', mrpMultiplier: 7.49 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Himalaya & Patanjali Hair Care',
    manufacturer: 'Himalaya Wellness / Patanjali Ayurved',
    category: 'Shampoo & Hair Care',
    hsnCode: '33051090',
    gstRate: 18,
    dosageForm: 'Shampoo',
    productType: 'Cosmetic',
    variants: ['Himalaya Anti-Hair Fall Bhringraj Shampoo', 'Himalaya Anti-Dandruff Tea Tree Shampoo', 'Himalaya Gentle Protein Shampoo', 'Patanjali Kesh Kanti Reetha Hair Cleanser', 'Patanjali Kesh Kanti Anti-Dandruff Shampoo', 'Patanjali Kesh Kanti Milk Protein Shampoo'],
    packs: [
      { label: '50ml Travel Pack', mrpMultiplier: 0.55 },
      { label: '100ml Small Bottle', mrpMultiplier: 1.05 },
      { label: '200ml Medium Bottle', mrpMultiplier: 1.95 },
      { label: '400ml Big Bottle', mrpMultiplier: 3.5 },
      { label: '700ml Family Pack', mrpMultiplier: 5.4 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Pharmacy Medicated Hair Shampoos',
    manufacturer: 'Glenmark / Johnson & Johnson / Abbott / Cipla / Torque',
    category: 'Shampoo & Hair Care',
    hsnCode: '30049099',
    gstRate: 12,
    dosageForm: 'Medicated Shampoo',
    productType: 'Cosmetic',
    variants: ['Nizoral 2% Ketoconazole Anti-Dandruff Shampoo', 'Ketomac Ketoconazole Medicated Shampoo', 'Scalpe Plus Anti-Dandruff Expert Shampoo', 'Scalpe Pro Daily Anti-Dandruff Shampoo', 'Selsun Selenium Sulfide Suspension Shampoo', 'Cipla 8X Ciclopirox Antidandruff Shampoo'],
    packs: [
      { label: '50ml Small Bottle', mrpMultiplier: 2.1 },
      { label: '75ml Standard Bottle', mrpMultiplier: 2.95 },
      { label: '100ml Medium Bottle', mrpMultiplier: 3.6 },
      { label: '150ml Big Bottle', mrpMultiplier: 4.8 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Hair Oils, Serums & Conditioners',
    manufacturer: 'Marico / Bajaj / Dabur / Emami / L\'Oreal',
    category: 'Shampoo & Hair Care',
    hsnCode: '33059019',
    gstRate: 18,
    dosageForm: 'Hair Oil / Serum',
    productType: 'Cosmetic',
    variants: ['Parachute 100% Pure Coconut Hair Oil', 'Parachute Advansed Jasmine Hair Oil', 'Bajaj Almond Drops Non-Sticky Hair Oil', 'Dabur Amla Hair Oil', 'Navratna Ayurvedic Cool Hair Oil', 'Livon Anti-Frizz Hair Serum', 'Streax Walnut Smooth Hair Serum', 'Dove Intense Repair Hair Conditioner'],
    packs: [
      { label: '20ml Pocket Pack', mrpMultiplier: 0.45 },
      { label: '50ml Small Bottle', mrpMultiplier: 0.75 },
      { label: '100ml Medium Bottle', mrpMultiplier: 1.2 },
      { label: '200ml Standard Bottle', mrpMultiplier: 2.1 },
      { label: '300ml Value Bottle', mrpMultiplier: 2.8 },
      { label: '500ml Big Bottle', mrpMultiplier: 4.1 }
    ],
    baseMrp100: 100
  }
];

// ALL Face Wash, Facial Cleanser & Skin Care Brands — Small Tubes to Big Pumps
export const FACE_WASH_AND_SKIN_COSMETIC_GROUPS: CosmeticPackMatrixGroup[] = [
  {
    brand: 'Himalaya Face Wash',
    manufacturer: 'Himalaya Wellness Company',
    category: 'Cosmetics & Beauty',
    hsnCode: '33049990',
    gstRate: 18,
    dosageForm: 'Face Wash',
    productType: 'Cosmetic',
    variants: ['Purifying Neem Face Wash', 'Oil Clear Lemon Face Wash', 'Tan Removal Orange Face Wash', 'Kesar Natural Glow Face Wash', 'Gentle Exfoliating Walnut Scrub', 'Aloe Vera Moisturizing Face Wash'],
    packs: [
      { label: '15ml Pocket Tube', mrpMultiplier: 0.25 },
      { label: '50ml Small Tube', mrpMultiplier: 0.85 },
      { label: '100ml Standard Tube', mrpMultiplier: 1.55 },
      { label: '150ml Medium Tube', mrpMultiplier: 2.15 },
      { label: '200ml Big Tube', mrpMultiplier: 2.65 },
      { label: '300ml Pump Bottle', mrpMultiplier: 3.65 },
      { label: '400ml Jumbo Pump', mrpMultiplier: 4.65 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Garnier Face Wash',
    manufacturer: "L'Oreal India Pvt Ltd",
    category: 'Cosmetics & Beauty',
    hsnCode: '33049990',
    gstRate: 18,
    dosageForm: 'Face Wash',
    productType: 'Cosmetic',
    variants: ['Bright Complete Vitamin C Face Wash', 'AcnoFight Pimple Clearing Face Wash', 'Pure Active Neem Purifying Face Wash', 'Men TurboBright Anti-Pollution Charcoal Wash', 'Men AcnoFight Pimple Clearing Wash', 'Men PowerWhite Shaving + Cleansing Duo'],
    packs: [
      { label: '20g Pocket Tube', mrpMultiplier: 0.45 },
      { label: '50g Small Tube', mrpMultiplier: 1.15 },
      { label: '100g Standard Tube', mrpMultiplier: 1.99 },
      { label: '150g Big Tube', mrpMultiplier: 2.75 },
      { label: '200g Value Pack', mrpMultiplier: 3.45 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Ponds Face Wash',
    manufacturer: 'Hindustan Unilever Ltd',
    category: 'Cosmetics & Beauty',
    hsnCode: '33049990',
    gstRate: 18,
    dosageForm: 'Face Wash',
    productType: 'Cosmetic',
    variants: ['Bright Beauty Spotless Glow Face Wash', 'Pure Detox Anti-Pollution Activated Charcoal Wash', 'Pimple Clear Anti-Acne Face Wash', 'Hydra Light Hyaluronic Face Wash', 'Men Pollution Out Charcoal Wash', 'Men Energy Charge Coffee Face Wash'],
    packs: [
      { label: '15g Mini Tube', mrpMultiplier: 0.35 },
      { label: '50g Small Tube', mrpMultiplier: 0.99 },
      { label: '100g Standard Tube', mrpMultiplier: 1.85 },
      { label: '150g Medium Tube', mrpMultiplier: 2.45 },
      { label: '200g Big Tube', mrpMultiplier: 3.15 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Nivea Face Wash',
    manufacturer: 'Beiersdorf / Nivea India',
    category: 'Cosmetics & Beauty',
    hsnCode: '33049990',
    gstRate: 18,
    dosageForm: 'Face Wash',
    productType: 'Cosmetic',
    variants: ['Milk Delights Fine Gramflour Besan Face Wash', 'Milk Delights Honey Moisturizing Face Wash', 'Milk Delights Rosewater Sensitive Wash', 'Men Dark Spot Reduction Oil Control Wash', 'Men All-in-1 Charcoal Face Wash', 'Men Protect & Care Deep Clean Wash'],
    packs: [
      { label: '50ml Small Tube', mrpMultiplier: 1.15 },
      { label: '100ml Standard Bottle', mrpMultiplier: 2.15 },
      { label: '150ml Big Tube', mrpMultiplier: 2.95 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Clean & Clear / Everyuth',
    manufacturer: 'JNTL Consumer Health / Zydus Wellness',
    category: 'Cosmetics & Beauty',
    hsnCode: '33049990',
    gstRate: 18,
    dosageForm: 'Face Wash',
    productType: 'Cosmetic',
    variants: ['Clean & Clear Foaming Oil-Free Face Wash', 'Clean & Clear Morning Energy Lemon Face Wash', 'Clean & Clear Morning Energy Berry Wash', 'Everyuth Naturals Tulsi Turmeric Face Wash', 'Everyuth Naturals Neem Face Wash', 'Everyuth Naturals Walnut Exfoliating Scrub', 'Everyuth Golden Glow Peel-Off Mask'],
    packs: [
      { label: '25g Pocket Tube', mrpMultiplier: 0.45 },
      { label: '50ml Small Pack', mrpMultiplier: 0.85 },
      { label: '100ml Standard Pack', mrpMultiplier: 1.55 },
      { label: '150ml Big Pack', mrpMultiplier: 2.25 },
      { label: '240ml Family Pump', mrpMultiplier: 3.35 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Lakme & Glow & Lovely',
    manufacturer: 'Hindustan Unilever Ltd',
    category: 'Cosmetics & Beauty',
    hsnCode: '33049990',
    gstRate: 18,
    dosageForm: 'Face Wash',
    productType: 'Cosmetic',
    variants: ['Lakme Blush & Glow Strawberry Gel Face Wash', 'Lakme Blush & Glow Lemon Fresh Face Wash', 'Lakme Vitamin C+ Brilliance Wash', 'Lakme Absolute Perfect Radiance Facial Foam', 'Glow & Lovely Hydra Glow Rose Face Wash', 'Fair & Handsome Instant Radiance Face Wash'],
    packs: [
      { label: '20g Travel Tube', mrpMultiplier: 0.45 },
      { label: '50g Small Tube', mrpMultiplier: 1.15 },
      { label: '100g Standard Tube', mrpMultiplier: 2.25 },
      { label: '150g Big Tube', mrpMultiplier: 3.1 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Mamaearth / Wow / Dot & Key / Plum',
    manufacturer: 'Honasa / Body Cupid / Dot & Key / Pureplay',
    category: 'Cosmetics & Beauty',
    hsnCode: '33049990',
    gstRate: 18,
    dosageForm: 'Face Wash',
    productType: 'Cosmetic',
    variants: ['Mamaearth Ubtan Turmeric & Saffron Face Wash', 'Mamaearth Vitamin C Foaming Face Wash', 'Mamaearth Tea Tree Neem Acne Face Wash', 'Mamaearth Rice Water Niacinamide Face Wash', 'Wow Skin Science Apple Cider Vinegar Face Wash', 'Plum Green Tea Pore Cleansing Face Wash', 'Dot & Key Barrier Repair Gentle Face Wash'],
    packs: [
      { label: '25ml Mini Tube', mrpMultiplier: 0.79 },
      { label: '50ml Travel Pack', mrpMultiplier: 1.49 },
      { label: '100ml Standard Tube', mrpMultiplier: 2.59 },
      { label: '150ml Foaming Pump', mrpMultiplier: 3.99 },
      { label: '250ml Big Pack', mrpMultiplier: 4.99 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Dermatologist & Pharmacy Cleansers',
    manufacturer: 'Galderma / Uprising Minimalist / Cipla / Torrent / Ethicare',
    category: 'Dermatological / Skin Care',
    hsnCode: '34013019',
    gstRate: 18,
    dosageForm: 'Face Cleanser',
    productType: 'Cosmetic',
    variants: ['Cetaphil Gentle Skin Cleanser', 'Cetaphil Oily Skin Cleanser', 'Minimalist 2% Salicylic Acid Face Wash', 'Minimalist 6% Oat Extract Gentle Cleanser', 'Simple Kind To Skin Refreshing Facial Wash', 'Neutrogena Oil-Free Acne Face Wash', 'Ahaglow Skin Rejuvenating Foaming Face Wash', 'Saslic DS 2% Salicylic Acne Foaming Wash', 'Ethiglo Deep Cleansing Whitening Face Wash'],
    packs: [
      { label: '50ml Small Pack', mrpMultiplier: 2.15 },
      { label: '100ml Standard Pack', mrpMultiplier: 3.29 },
      { label: '125ml Pharmacy Bottle', mrpMultiplier: 3.99 },
      { label: '250ml Medium Bottle', mrpMultiplier: 6.45 },
      { label: '500ml Big Pump', mrpMultiplier: 10.99 },
      { label: '1000ml (1L) Clinical Jumbo', mrpMultiplier: 16.99 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Patanjali / Vicco / Medimix Face Wash',
    manufacturer: 'Patanjali / Vicco Labs / Cholayil',
    category: 'Cosmetics & Beauty',
    hsnCode: '33049990',
    gstRate: 18,
    dosageForm: 'Face Wash',
    productType: 'Cosmetic',
    variants: ['Vicco Turmeric Ayurvedic Skin Cream', 'Vicco Turmeric WSO Cream', 'Vicco Turmeric Ayurvedic Face Wash', 'Patanjali Saundarya Neem-Tulsi Face Wash', 'Patanjali Saundarya Aloevera Gel Face Wash', 'Medimix Ayurvedic Anti-Pimple Face Wash'],
    packs: [
      { label: '25g Pocket Tube', mrpMultiplier: 0.48 },
      { label: '60g Small Tube', mrpMultiplier: 0.95 },
      { label: '100g Standard Tube', mrpMultiplier: 1.55 },
      { label: '150g Big Tube', mrpMultiplier: 2.25 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Cosmetic Creams, Lotions & Sunscreens',
    manufacturer: 'HUL / Beiersdorf / Emami / Galderma / Piramal',
    category: 'Cosmetics & Beauty',
    hsnCode: '33049990',
    gstRate: 18,
    dosageForm: 'Cosmetic Cream / Lotion',
    productType: 'Cosmetic',
    variants: ['Glow & Lovely Advanced Multi-Vitamin Cream', 'Boroplus Antiseptic Moisturizing Cream', 'Boroline Antiseptic Night Cream', 'Nivea Soft Light Moisturizing Cream', 'Nivea Body Milk Nourishing Lotion', 'Vaseline Intensive Care Deep Restore Lotion', 'Vaseline Original Pure Skin Jelly', 'Lakme Sun Expert SPF 50 PA+++ Sunscreen', 'Neutrogena Ultra Sheer SPF 50+ Sunblock', 'Lacto Calamine Oil Balance Lotion', 'Ponds Cold Cream Nourishing Honey'],
    packs: [
      { label: '18g Mini Pouch / Tube', mrpMultiplier: 0.42 },
      { label: '50ml Small Pack', mrpMultiplier: 1.25 },
      { label: '100ml Standard Pack', mrpMultiplier: 2.15 },
      { label: '200ml Big Bottle / Jar', mrpMultiplier: 3.45 },
      { label: '400ml Jumbo Pump', mrpMultiplier: 5.45 }
    ],
    baseMrp100: 100
  },
  {
    brand: 'Soaps, Body Wash, Talc & Deodorants',
    manufacturer: 'HUL / Reckitt / Godrej / Vini Fogg / Nivea',
    category: 'Soaps, Body Wash & Sanitizers',
    hsnCode: '34011190',
    gstRate: 18,
    dosageForm: 'Personal Care Cosmetic',
    productType: 'Cosmetic',
    variants: ['Dove Cream Beauty Bathing Bar', 'Pears Pure & Gentle Amber Soap', 'Dettol Skincare Moisturizing Bar', 'Medimix 18 Herbs Ayurvedic Soap', 'Santoor Sandal & Turmeric Soap', 'Nivea Deep Moisture Shower Body Wash', 'Nivea Pearl & Beauty Roll-On Deo', 'Fogg Napoleon / Marco Body Spray', 'Wild Stone Ultra Sensual Deo', 'Ponds Dreamflower Talcum Powder', 'Nycil Germ Expert Prickly Heat Powder', 'Dabur Gulabari Pure Rose Water'],
    packs: [
      { label: '50ml / 75g Small', mrpMultiplier: 0.55 },
      { label: '100ml / 125g Standard', mrpMultiplier: 1.15 },
      { label: '250ml / 3x100g Value Pack', mrpMultiplier: 2.1 },
      { label: '500ml Big Bottle / Combo', mrpMultiplier: 3.45 }
    ],
    baseMrp100: 100
  }
];
