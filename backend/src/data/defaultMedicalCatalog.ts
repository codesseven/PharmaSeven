import * as fs from 'fs';
import * as path from 'path';
import * as vm from 'vm';
import {
  PUNE_REGULAR_MEDICAL_ITEMS,
  SHAMPOO_AND_HAIR_CARE_GROUPS,
  FACE_WASH_AND_SKIN_COSMETIC_GROUPS,
  type CosmeticPackMatrixGroup
} from './puneAndCosmeticCatalog';

export interface DefaultCatalogItem {
  id: string;
  name: string;
  genericName: string;
  brand: string;
  manufacturer: string;
  composition: string;
  category: string;
  salt: string;
  hsnCode: string;
  gstRate: number;
  standardMrp: number;
  purchasePrice: number;
  sellingPrice: number;
  barcode: string;
  rackNumber: string;
  prescriptionCategory: 'OTC' | 'Schedule H' | 'Schedule H1';
  dosageForm: string;
  productType: 'Standard' | 'Generic' | 'FMCG' | 'Syrup' | 'Cosmetic' | 'Beverage' | 'Surgical';
  standardPackaging: string;
  therapeuticClass: string;
  isDefault: true;
}

function buildValidEan13(seedIndex: number): string {
  // Deterministic 12 digits starting with GS1 India prefix 8907
  const body = `8907${String(seedIndex).padStart(8, '0')}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = body.charCodeAt(i) - 48;
    sum += i % 2 === 0 ? d : d * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return `${body}${check}`;
}

function loadLegacySeedMasterList(): any[] {
  const candidates = [
    path.resolve(process.cwd(), 'server', 'data', 'masterMedicines.js'),
    path.resolve(process.cwd(), '..', 'server', 'data', 'masterMedicines.js'),
    path.resolve(__dirname, '..', '..', '..', 'server', 'data', 'masterMedicines.js')
  ];

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        const raw = fs.readFileSync(p, 'utf8');
        const jsonStr = raw
          .replace(/^[\s\S]*?export const initialMasterMedicines =\s*/, '')
          .replace(/;\s*$/, '');
        const parsed = vm.runInNewContext(`(${jsonStr})`, Object.create(null), { timeout: 1500 });
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch {
        // ignore parse fallback
      }
    }
  }
  return [];
}

interface MoleculeSpec {
  stem: string;
  salt: string;
  composition: string;
  category: string;
  hsnCode: string;
  gstRate: number;
  baseMrp: number;
  schedule: 'OTC' | 'Schedule H' | 'Schedule H1';
  form: 'Tablet' | 'Capsule' | 'DT Tablet' | 'SR Tablet';
  pack: string;
  therapeuticClass: string;
}

const CORE_TABLET_MOLECULES: MoleculeSpec[] = [
  // Analgesics & Antipyretics
  { stem: 'Paracetamol 500mg', salt: 'Paracetamol', composition: 'Paracetamol IP 500mg', category: 'Analgesics & Antipyretics', hsnCode: '30049060', gstRate: 12, baseMrp: 20, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Antipyretic / Pain Relief' },
  { stem: 'Paracetamol 650mg', salt: 'Paracetamol', composition: 'Paracetamol IP 650mg', category: 'Analgesics & Antipyretics', hsnCode: '30049060', gstRate: 12, baseMrp: 34, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Antipyretic / Fever' },
  { stem: 'Ibuprofen 400mg + Paracetamol 325mg', salt: 'Ibuprofen + Paracetamol', composition: 'Ibuprofen 400mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', hsnCode: '30049060', gstRate: 12, baseMrp: 48, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 20', therapeuticClass: 'NSAID Analgesic' },
  { stem: 'Aceclofenac 100mg + Paracetamol 325mg', salt: 'Aceclofenac + Paracetamol', composition: 'Aceclofenac 100mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', hsnCode: '30049060', gstRate: 12, baseMrp: 86, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Anti-inflammatory' },
  { stem: 'Aceclofenac + Paracetamol + Serratiopeptidase', salt: 'Aceclofenac + Paracetamol + Serratiopeptidase', composition: 'Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg', category: 'Analgesics & Antipyretics', hsnCode: '30049060', gstRate: 12, baseMrp: 125, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Musculoskeletal Pain & Edema' },
  { stem: 'Diclofenac Sodium 50mg + Paracetamol 325mg', salt: 'Diclofenac + Paracetamol', composition: 'Diclofenac Sodium 50mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', hsnCode: '30049060', gstRate: 12, baseMrp: 44, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'NSAID Analgesic' },
  { stem: 'Diclofenac 50mg + Serratiopeptidase 10mg', salt: 'Diclofenac + Serratiopeptidase', composition: 'Diclofenac 50mg + Serratiopeptidase 10mg', category: 'Analgesics & Antipyretics', hsnCode: '30049060', gstRate: 12, baseMrp: 98, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Pain & Swelling' },
  { stem: 'Etoricoxib 60mg', salt: 'Etoricoxib', composition: 'Etoricoxib IP 60mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 112, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'COX-2 Inhibitor' },
  { stem: 'Etoricoxib 90mg', salt: 'Etoricoxib', composition: 'Etoricoxib IP 90mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 148, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Arthritis Pain' },
  { stem: 'Etoricoxib 60mg + Thiocolchicoside 4mg', salt: 'Etoricoxib + Thiocolchicoside', composition: 'Etoricoxib 60mg + Thiocolchicoside 4mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 224, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Muscle Relaxant + Analgesic' },
  { stem: 'Mefenamic Acid 250mg + Dicyclomine 10mg', salt: 'Mefenamic Acid + Dicyclomine', composition: 'Mefenamic Acid 250mg + Dicyclomine HCl 10mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 54, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Antispasmodic' },
  { stem: 'Mefenamic Acid 500mg + Paracetamol 325mg', salt: 'Mefenamic Acid + Paracetamol', composition: 'Mefenamic Acid 500mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 68, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Analgesic' },
  { stem: 'Nimesulide 100mg + Paracetamol 325mg', salt: 'Nimesulide + Paracetamol', composition: 'Nimesulide 100mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 55, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Pain Relief' },
  { stem: 'Tramadol 37.5mg + Paracetamol 325mg', salt: 'Tramadol + Paracetamol', composition: 'Tramadol HCl 37.5mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 138, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Central Analgesic' },
  { stem: 'Naproxen Sodium 500mg + Domperidone 10mg', salt: 'Naproxen + Domperidone', composition: 'Naproxen Sodium 500mg + Domperidone 10mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 135, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Migraine / NSAID' },

  // Antibiotics
  { stem: 'Amoxicillin 500mg + Clavulanic Acid 125mg', salt: 'Amoxicillin + Clavulanic Acid', composition: 'Amoxicillin 500mg + Potassium Clavulanate 125mg', category: 'Antibiotics', hsnCode: '30041010', gstRate: 12, baseMrp: 205, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Broad Spectrum Penicillin' },
  { stem: 'Amoxicillin 250mg + Clavulanic Acid 125mg', salt: 'Amoxicillin + Clavulanic Acid', composition: 'Amoxicillin 250mg + Potassium Clavulanate 125mg', category: 'Antibiotics', hsnCode: '30041010', gstRate: 12, baseMrp: 145, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Pediatric / Mild Antibiotic' },
  { stem: 'Amoxicillin 500mg', salt: 'Amoxicillin', composition: 'Amoxicillin Trihydrate IP 500mg', category: 'Antibiotics', hsnCode: '30041010', gstRate: 12, baseMrp: 78, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Penicillin Antibiotic' },
  { stem: 'Azithromycin 500mg', salt: 'Azithromycin', composition: 'Azithromycin IP 500mg', category: 'Antibiotics', hsnCode: '30042099', gstRate: 12, baseMrp: 128, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 5', therapeuticClass: 'Macrolide Antibiotic' },
  { stem: 'Azithromycin 250mg', salt: 'Azithromycin', composition: 'Azithromycin IP 250mg', category: 'Antibiotics', hsnCode: '30042099', gstRate: 12, baseMrp: 72, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 6', therapeuticClass: 'Macrolide Antibiotic' },
  { stem: 'Cefixime 200mg', salt: 'Cefixime', composition: 'Cefixime Trihydrate IP 200mg', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 112, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: '3rd Gen Cephalosporin' },
  { stem: 'Cefixime 200mg + Ofloxacin 200mg', salt: 'Cefixime + Ofloxacin', composition: 'Cefixime 200mg + Ofloxacin 200mg', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 165, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Dual Antibacterial' },
  { stem: 'Cefixime 200mg + Clavulanic Acid 125mg', salt: 'Cefixime + Clavulanate', composition: 'Cefixime 200mg + Potassium Clavulanate 125mg', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 245, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Cephalosporin + BLI' },
  { stem: 'Cefuroxime Axetil 500mg', salt: 'Cefuroxime', composition: 'Cefuroxime Axetil IP 500mg', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 380, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: '2nd Gen Cephalosporin' },
  { stem: 'Cefuroxime Axetil 250mg', salt: 'Cefuroxime', composition: 'Cefuroxime Axetil IP 250mg', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 210, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: '2nd Gen Cephalosporin' },
  { stem: 'Cefpodoxime Proxetil 200mg', salt: 'Cefpodoxime', composition: 'Cefpodoxime Proxetil IP 200mg', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 195, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: '3rd Gen Cephalosporin' },
  { stem: 'Cefpodoxime 200mg + Clavulanic Acid 125mg', salt: 'Cefpodoxime + Clavulanate', composition: 'Cefpodoxime 200mg + Potassium Clavulanate 125mg', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 295, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Respiratory Antibiotic' },
  { stem: 'Ciprofloxacin 500mg', salt: 'Ciprofloxacin', composition: 'Ciprofloxacin HCl IP 500mg', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 48, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Fluoroquinolone' },
  { stem: 'Ofloxacin 200mg', salt: 'Ofloxacin', composition: 'Ofloxacin IP 200mg', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 66, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Fluoroquinolone' },
  { stem: 'Ofloxacin 200mg + Ornidazole 500mg', salt: 'Ofloxacin + Ornidazole', composition: 'Ofloxacin 200mg + Ornidazole 500mg', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 118, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'GI Infection Antibiotic' },
  { stem: 'Norfloxacin 400mg + Tinidazole 600mg', salt: 'Norfloxacin + Tinidazole', composition: 'Norfloxacin 400mg + Tinidazole 600mg', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 98, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'GI Antibacterial' },
  { stem: 'Levofloxacin 500mg', salt: 'Levofloxacin', composition: 'Levofloxacin Hemihydrate IP 500mg', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 105, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Fluoroquinolone' },
  { stem: 'Levofloxacin 750mg', salt: 'Levofloxacin', composition: 'Levofloxacin Hemihydrate IP 750mg', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 142, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Fluoroquinolone' },
  { stem: 'Doxycycline 100mg + Lactic Acid Bacillus', salt: 'Doxycycline + Lactic Acid Bacillus', composition: 'Doxycycline HCl 100mg + Lactic Acid Bacillus', category: 'Antibiotics', hsnCode: '30042041', gstRate: 12, baseMrp: 92, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Tetracycline Antibiotic' },
  { stem: 'Metronidazole 400mg', salt: 'Metronidazole', composition: 'Metronidazole IP 400mg', category: 'Antibiotics', hsnCode: '30049022', gstRate: 12, baseMrp: 24, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Nitroimidazole Anti-amoebic' },
  { stem: 'Linezolid 600mg', salt: 'Linezolid', composition: 'Linezolid IP 600mg', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 390, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Oxazolidinone Antibiotic' },
  { stem: 'Faropenem Sodium 200mg', salt: 'Faropenem', composition: 'Faropenem Sodium 200mg', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 480, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 6', therapeuticClass: 'Penem Antibiotic' },
  { stem: 'Clindamycin 300mg', salt: 'Clindamycin', composition: 'Clindamycin HCl IP 300mg', category: 'Antibiotics', hsnCode: '30042099', gstRate: 12, baseMrp: 235, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Lincosamide Antibiotic' },
  { stem: 'Nitrofurantoin 100mg SR', salt: 'Nitrofurantoin', composition: 'Nitrofurantoin IP 100mg Sustained Release', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 145, schedule: 'Schedule H', form: 'SR Tablet', pack: 'Strip of 10', therapeuticClass: 'Urinary Antiseptic' },
  { stem: 'Rifaximin 400mg', salt: 'Rifaximin', composition: 'Rifaximin 400mg', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 310, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Gut-Selective Antibiotic' },

  // Gastrointestinal & Antacids
  { stem: 'Pantoprazole 40mg', salt: 'Pantoprazole', composition: 'Pantoprazole Sodium Gastro-Resistant IP 40mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 112, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Proton Pump Inhibitor' },
  { stem: 'Pantoprazole 40mg + Domperidone 30mg SR', salt: 'Pantoprazole + Domperidone', composition: 'Pantoprazole 40mg + Domperidone 30mg SR', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 188, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 15', therapeuticClass: 'PPI + Prokinetic' },
  { stem: 'Pantoprazole 40mg + Levosulpiride 75mg SR', salt: 'Pantoprazole + Levosulpiride', composition: 'Pantoprazole 40mg + Levosulpiride 75mg SR', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 245, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'GERD / Dyspepsia' },
  { stem: 'Rabeprazole 20mg', salt: 'Rabeprazole', composition: 'Rabeprazole Sodium IP 20mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 118, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Proton Pump Inhibitor' },
  { stem: 'Rabeprazole 20mg + Domperidone 30mg SR', salt: 'Rabeprazole + Domperidone', composition: 'Rabeprazole 20mg + Domperidone 30mg SR', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 196, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 15', therapeuticClass: 'PPI + Prokinetic' },
  { stem: 'Rabeprazole 20mg + Levosulpiride 75mg SR', salt: 'Rabeprazole + Levosulpiride', composition: 'Rabeprazole 20mg + Levosulpiride 75mg SR', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 255, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'GERD Management' },
  { stem: 'Omeprazole 20mg', salt: 'Omeprazole', composition: 'Omeprazole IP 20mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 58, schedule: 'OTC', form: 'Capsule', pack: 'Strip of 20', therapeuticClass: 'Antacid / PPI' },
  { stem: 'Omeprazole 20mg + Domperidone 10mg', salt: 'Omeprazole + Domperidone', composition: 'Omeprazole 20mg + Domperidone 10mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 98, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 15', therapeuticClass: 'Anti-reflux' },
  { stem: 'Esomeprazole 40mg', salt: 'Esomeprazole', composition: 'Esomeprazole Magnesium 40mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 132, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Proton Pump Inhibitor' },
  { stem: 'Esomeprazole 40mg + Domperidone 30mg SR', salt: 'Esomeprazole + Domperidone', composition: 'Esomeprazole 40mg + Domperidone 30mg SR', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 215, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'PPI + Prokinetic' },
  { stem: 'Ranitidine 150mg', salt: 'Ranitidine', composition: 'Ranitidine HCl IP 150mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 42, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 30', therapeuticClass: 'H2 Receptor Blocker' },
  { stem: 'Ondansetron 4mg MD', salt: 'Ondansetron', composition: 'Ondansetron Hydrochloride IP 4mg Mouth Dissolving', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 52, schedule: 'Schedule H', form: 'DT Tablet', pack: 'Strip of 10', therapeuticClass: 'Antiemetic' },
  { stem: 'Domperidone 10mg', salt: 'Domperidone', composition: 'Domperidone IP 10mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 36, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Prokinetic / Anti-Nausea' },
  { stem: 'Loperamide 2mg', salt: 'Loperamide', composition: 'Loperamide HCl IP 2mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 26, schedule: 'OTC', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Antidiarrheal' },
  { stem: 'Drotaverine 80mg + Mefenamic Acid 250mg', salt: 'Drotaverine + Mefenamic Acid', composition: 'Drotaverine HCl 80mg + Mefenamic Acid 250mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 118, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Smooth Muscle Antispasmodic' },
  { stem: 'Prebiotic + Probiotic Digestive Flora', salt: 'Lactobacillus + Bifidobacterium + FOS', composition: 'Multi-Strain Probiotic 1.25 Billion Spores', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 168, schedule: 'OTC', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Gut Microbiome Support' },
  { stem: 'Ursodeoxycholic Acid 300mg', salt: 'Ursodeoxycholic Acid', composition: 'Ursodeoxycholic Acid IP 300mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 420, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Hepatoprotective' },
  { stem: 'Bisacodyl 5mg', salt: 'Bisacodyl', composition: 'Bisacodyl IP 5mg Enteric Coated', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 18, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Laxative' },

  // Cardiovascular
  { stem: 'Telmisartan 40mg', salt: 'Telmisartan', composition: 'Telmisartan IP 40mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 185, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'ARB Antihypertensive' },
  { stem: 'Telmisartan 80mg', salt: 'Telmisartan', composition: 'Telmisartan IP 80mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 295, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'ARB Antihypertensive' },
  { stem: 'Telmisartan 40mg + Amlodipine 5mg', salt: 'Telmisartan + Amlodipine', composition: 'Telmisartan 40mg + Amlodipine Besylate 5mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 245, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Dual Antihypertensive' },
  { stem: 'Telmisartan 40mg + Hydrochlorothiazide 12.5mg', salt: 'Telmisartan + Hydrochlorothiazide', composition: 'Telmisartan 40mg + Hydrochlorothiazide 12.5mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 255, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Antihypertensive + Diuretic' },
  { stem: 'Telmisartan 40mg + Chlorthalidone 12.5mg', salt: 'Telmisartan + Chlorthalidone', composition: 'Telmisartan 40mg + Chlorthalidone 12.5mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 265, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'BP Control' },
  { stem: 'Amlodipine 5mg', salt: 'Amlodipine', composition: 'Amlodipine Besylate IP 5mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 48, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Calcium Channel Blocker' },
  { stem: 'Amlodipine 5mg + Atenolol 50mg', salt: 'Amlodipine + Atenolol', composition: 'Amlodipine 5mg + Atenolol 50mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 68, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'CCB + Beta Blocker' },
  { stem: 'Losartan Potassium 50mg', salt: 'Losartan', composition: 'Losartan Potassium IP 50mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 86, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'ARB Antihypertensive' },
  { stem: 'Metoprolol Succinate ER 25mg', salt: 'Metoprolol', composition: 'Metoprolol Succinate ER IP 25mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 98, schedule: 'Schedule H', form: 'SR Tablet', pack: 'Strip of 15', therapeuticClass: 'Beta Blocker' },
  { stem: 'Metoprolol Succinate ER 50mg', salt: 'Metoprolol', composition: 'Metoprolol Succinate ER IP 50mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 142, schedule: 'Schedule H', form: 'SR Tablet', pack: 'Strip of 15', therapeuticClass: 'Beta Blocker' },
  { stem: 'Bisoprolol Fumarate 5mg', salt: 'Bisoprolol', composition: 'Bisoprolol Fumarate IP 5mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 112, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Cardioselective Beta Blocker' },
  { stem: 'Atorvastatin 10mg', salt: 'Atorvastatin', composition: 'Atorvastatin Calcium IP 10mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 92, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Statin Lipid Lowering' },
  { stem: 'Atorvastatin 20mg', salt: 'Atorvastatin', composition: 'Atorvastatin Calcium IP 20mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 168, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Statin Lipid Lowering' },
  { stem: 'Atorvastatin 40mg', salt: 'Atorvastatin', composition: 'Atorvastatin Calcium IP 40mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 245, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'High-Intensity Statin' },
  { stem: 'Rosuvastatin 10mg', salt: 'Rosuvastatin', composition: 'Rosuvastatin Calcium IP 10mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 175, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Cholesterol Control' },
  { stem: 'Rosuvastatin 20mg', salt: 'Rosuvastatin', composition: 'Rosuvastatin Calcium IP 20mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 285, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Cholesterol Control' },
  { stem: 'Rosuvastatin 10mg + Aspirin 75mg', salt: 'Rosuvastatin + Aspirin', composition: 'Rosuvastatin 10mg + Aspirin 75mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 155, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Cardiac Prophylaxis' },
  { stem: 'Aspirin 75mg + Clopidogrel 75mg', salt: 'Aspirin + Clopidogrel', composition: 'Aspirin 75mg + Clopidogrel 75mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 118, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 15', therapeuticClass: 'Antiplatelet Therapy' },
  { stem: 'Clopidogrel 75mg', salt: 'Clopidogrel', composition: 'Clopidogrel Bisulfate IP 75mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 95, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Antiplatelet Agent' },
  { stem: 'Furosemide 40mg', salt: 'Furosemide', composition: 'Furosemide IP 40mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 28, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Loop Diuretic' },
  { stem: 'Torsemide 10mg', salt: 'Torsemide', composition: 'Torsemide IP 10mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 76, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Diuretic' },

  // Diabetic Care
  { stem: 'Metformin HCl SR 500mg', salt: 'Metformin', composition: 'Metformin Hydrochloride IP 500mg Sustained Release', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 5, baseMrp: 42, schedule: 'Schedule H', form: 'SR Tablet', pack: 'Strip of 20', therapeuticClass: 'Biguanide Antidiabetic' },
  { stem: 'Metformin HCl SR 1000mg', salt: 'Metformin', composition: 'Metformin Hydrochloride IP 1000mg Sustained Release', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 5, baseMrp: 76, schedule: 'Schedule H', form: 'SR Tablet', pack: 'Strip of 15', therapeuticClass: 'Biguanide Antidiabetic' },
  { stem: 'Glimepiride 1mg + Metformin 500mg SR', salt: 'Glimepiride + Metformin', composition: 'Glimepiride 1mg + Metformin HCl 500mg SR', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 5, baseMrp: 118, schedule: 'Schedule H', form: 'SR Tablet', pack: 'Strip of 15', therapeuticClass: 'Sulfonylurea + Biguanide' },
  { stem: 'Glimepiride 2mg + Metformin 500mg SR', salt: 'Glimepiride + Metformin', composition: 'Glimepiride 2mg + Metformin HCl 500mg SR', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 5, baseMrp: 152, schedule: 'Schedule H', form: 'SR Tablet', pack: 'Strip of 15', therapeuticClass: 'Sulfonylurea + Biguanide' },
  { stem: 'Glimepiride 1mg', salt: 'Glimepiride', composition: 'Glimepiride IP 1mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 5, baseMrp: 58, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Oral Hypoglycemic' },
  { stem: 'Glimepiride 2mg', salt: 'Glimepiride', composition: 'Glimepiride IP 2mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 5, baseMrp: 94, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Oral Hypoglycemic' },
  { stem: 'Glimepiride 2mg + Metformin 500mg + Voglibose 0.2mg', salt: 'Glimepiride + Metformin + Voglibose', composition: 'Glimepiride 2mg + Metformin 500mg + Voglibose 0.2mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 5, baseMrp: 215, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Triple Antidiabetic' },
  { stem: 'Teneligliptin 20mg', salt: 'Teneligliptin', composition: 'Teneligliptin Hydrobromide 20mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 12, baseMrp: 128, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'DPP-4 Inhibitor' },
  { stem: 'Teneligliptin 20mg + Metformin 500mg SR', salt: 'Teneligliptin + Metformin', composition: 'Teneligliptin 20mg + Metformin HCl 500mg SR', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 12, baseMrp: 165, schedule: 'Schedule H', form: 'SR Tablet', pack: 'Strip of 15', therapeuticClass: 'DPP-4 + Biguanide' },
  { stem: 'Sitagliptin 50mg + Metformin 500mg', salt: 'Sitagliptin + Metformin', composition: 'Sitagliptin Phosphate 50mg + Metformin HCl 500mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 12, baseMrp: 245, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Glycemic Control' },
  { stem: 'Vildagliptin 50mg + Metformin 500mg', salt: 'Vildagliptin + Metformin', composition: 'Vildagliptin 50mg + Metformin 500mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 12, baseMrp: 195, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'DPP-4 Combination' },
  { stem: 'Dapagliflozin 10mg', salt: 'Dapagliflozin', composition: 'Dapagliflozin 10mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 12, baseMrp: 195, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 14', therapeuticClass: 'SGLT2 Inhibitor' },
  { stem: 'Dapagliflozin 10mg + Metformin 500mg ER', salt: 'Dapagliflozin + Metformin', composition: 'Dapagliflozin 10mg + Metformin 500mg ER', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 12, baseMrp: 225, schedule: 'Schedule H', form: 'SR Tablet', pack: 'Strip of 10', therapeuticClass: 'SGLT2 + Biguanide' },
  { stem: 'Voglibose 0.3mg', salt: 'Voglibose', composition: 'Voglibose IP 0.3mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 5, baseMrp: 112, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Alpha-Glucosidase Inhibitor' },
  { stem: 'Gliclazide 80mg + Metformin 500mg', salt: 'Gliclazide + Metformin', composition: 'Gliclazide 80mg + Metformin 500mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 5, baseMrp: 122, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Antidiabetic Combination' },

  // Respiratory, Allergy & Anti-Cold
  { stem: 'Montelukast 10mg + Levocetirizine 5mg', salt: 'Montelukast + Levocetirizine', composition: 'Montelukast Sodium 10mg + Levocetirizine 5mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 185, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Anti-Allergic / Asthma' },
  { stem: 'Montelukast 10mg + Fexofenadine 120mg', salt: 'Montelukast + Fexofenadine', composition: 'Montelukast 10mg + Fexofenadine 120mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 215, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Allergic Rhinitis' },
  { stem: 'Levocetirizine 5mg', salt: 'Levocetirizine', composition: 'Levocetirizine Dihydrochloride IP 5mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 48, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: '2nd Gen Antihistamine' },
  { stem: 'Cetirizine 10mg', salt: 'Cetirizine', composition: 'Cetirizine Hydrochloride IP 10mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 22, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Antihistamine' },
  { stem: 'Fexofenadine 120mg', salt: 'Fexofenadine', composition: 'Fexofenadine HCl IP 120mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 145, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Non-Sedating Antihistamine' },
  { stem: 'Bilastine 20mg', salt: 'Bilastine', composition: 'Bilastine 20mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 158, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Antihistamine / Urticaria' },
  { stem: 'Acebrophylline 100mg', salt: 'Acebrophylline', composition: 'Acebrophylline 100mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 172, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Bronchodilator / Mucolytic' },
  { stem: 'Acebrophylline 200mg SR + Acetylcysteine 600mg', salt: 'Acebrophylline + Acetylcysteine', composition: 'Acebrophylline 200mg + N-Acetylcysteine 600mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 265, schedule: 'Schedule H', form: 'SR Tablet', pack: 'Strip of 10', therapeuticClass: 'COPD / Bronchitis' },
  { stem: 'Doxofylline 400mg', salt: 'Doxofylline', composition: 'Doxofylline 400mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 125, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Bronchodilator' },
  { stem: 'Chlorpheniramine + Phenylephrine + Paracetamol', salt: 'CPM + Phenylephrine + Paracetamol', composition: 'Paracetamol 500mg + Phenylephrine 10mg + CPM 2mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 58, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Cold & Sinus Relief' },
  { stem: 'Deflazacort 6mg', salt: 'Deflazacort', composition: 'Deflazacort 6mg', category: 'Respiratory', hsnCode: '30043990', gstRate: 12, baseMrp: 118, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Corticosteroid' },
  { stem: 'Methylprednisolone 8mg', salt: 'Methylprednisolone', composition: 'Methylprednisolone IP 8mg', category: 'Respiratory', hsnCode: '30043200', gstRate: 12, baseMrp: 95, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Anti-inflammatory Steroid' },

  // Vitamins, Neuro, Bone, Thyroid & Derma Tablets
  { stem: 'Calcium Carbonate 500mg + Vitamin D3 250 IU', salt: 'Calcium + Vitamin D3', composition: 'Elemental Calcium 500mg + Vitamin D3 250 IU', category: 'Vitamins & Minerals', hsnCode: '30045090', gstRate: 12, baseMrp: 128, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Calcium Supplement' },
  { stem: 'Cholecalciferol Vitamin D3 60000 IU', salt: 'Cholecalciferol', composition: 'Vitamin D3 60,000 IU Softgel', category: 'Vitamins & Minerals', hsnCode: '30045090', gstRate: 12, baseMrp: 138, schedule: 'OTC', form: 'Capsule', pack: 'Strip of 4', therapeuticClass: 'Vitamin D Supplement' },
  { stem: 'Vitamin B-Complex + Vitamin C + Zinc', salt: 'B-Complex + Vitamin C', composition: 'Thiamine + Riboflavin + Niacinamide + Ascorbic Acid + Zinc', category: 'Vitamins & Minerals', hsnCode: '30045020', gstRate: 12, baseMrp: 54, schedule: 'OTC', form: 'Capsule', pack: 'Strip of 20', therapeuticClass: 'Multivitamin Therapeutic' },
  { stem: 'Methylcobalamin 1500mcg + Alpha Lipoic Acid + Folic Acid', salt: 'Methylcobalamin + ALA', composition: 'Methylcobalamin 1500mcg + ALA 100mg + Pyridoxine 3mg', category: 'Vitamins & Minerals', hsnCode: '30045090', gstRate: 12, baseMrp: 198, schedule: 'OTC', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Neuropathic Supplement' },
  { stem: 'Methylcobalamin 750mcg + Pregabalin 75mg', salt: 'Pregabalin + Methylcobalamin', composition: 'Pregabalin 75mg + Methylcobalamin 750mcg', category: 'Vitamins & Minerals', hsnCode: '30049099', gstRate: 12, baseMrp: 225, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Neuropathic Pain' },
  { stem: 'Gabapentin 300mg + Methylcobalamin 500mcg', salt: 'Gabapentin + Methylcobalamin', composition: 'Gabapentin 300mg + Methylcobalamin 500mcg', category: 'Vitamins & Minerals', hsnCode: '30049099', gstRate: 12, baseMrp: 245, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Nerve Pain Management' },
  { stem: 'Ferrous Ascorbate 100mg + Folic Acid 1.5mg + Zinc', salt: 'Ferrous Ascorbate + Folic Acid', composition: 'Elemental Iron 100mg + Folic Acid 1.5mg', category: 'Vitamins & Minerals', hsnCode: '30049099', gstRate: 12, baseMrp: 158, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Hematinic / Anemia' },
  { stem: 'Folic Acid 5mg', salt: 'Folic Acid', composition: 'Folic Acid IP 5mg', category: 'Vitamins & Minerals', hsnCode: '30045090', gstRate: 12, baseMrp: 22, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 30', therapeuticClass: 'Vitamin B9' },
  { stem: 'Vitamin C 500mg Chewable', salt: 'Ascorbic Acid', composition: 'Ascorbic Acid 400mg + Sodium Ascorbate 100mg', category: 'Vitamins & Minerals', hsnCode: '30045034', gstRate: 12, baseMrp: 28, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Immunity Vitamin C' },
  { stem: 'Vitamin E 400mg Softgel', salt: 'Tocopheryl Acetate', composition: 'Vitamin E IP 400mg', category: 'Vitamins & Minerals', hsnCode: '30045035', gstRate: 12, baseMrp: 44, schedule: 'OTC', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Antioxidant' },
  { stem: 'Omega-3 Fatty Acid + Coenzyme Q10', salt: 'Omega-3 + CoQ10', composition: 'EPA + DHA + CoQ10 100mg + Lycopene', category: 'Vitamins & Minerals', hsnCode: '30049099', gstRate: 18, baseMrp: 310, schedule: 'OTC', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Cardiac Antioxidant' },
  { stem: 'Levothyroxine Sodium 25mcg', salt: 'Levothyroxine', composition: 'Levothyroxine Sodium IP 25mcg', category: 'Diabetic Care', hsnCode: '30043990', gstRate: 5, baseMrp: 132, schedule: 'Schedule H', form: 'Tablet', pack: 'Bottle of 100', therapeuticClass: 'Thyroid Hormone' },
  { stem: 'Levothyroxine Sodium 50mcg', salt: 'Levothyroxine', composition: 'Levothyroxine Sodium IP 50mcg', category: 'Diabetic Care', hsnCode: '30043990', gstRate: 5, baseMrp: 148, schedule: 'Schedule H', form: 'Tablet', pack: 'Bottle of 100', therapeuticClass: 'Thyroid Hormone' },
  { stem: 'Levothyroxine Sodium 100mcg', salt: 'Levothyroxine', composition: 'Levothyroxine Sodium IP 100mcg', category: 'Diabetic Care', hsnCode: '30043990', gstRate: 5, baseMrp: 165, schedule: 'Schedule H', form: 'Tablet', pack: 'Bottle of 100', therapeuticClass: 'Thyroid Hormone' },
  { stem: 'Itraconazole 100mg', salt: 'Itraconazole', composition: 'Itraconazole Pellets 100mg', category: 'Dermatological / Skin Care', hsnCode: '30049099', gstRate: 12, baseMrp: 195, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Oral Antifungal' },
  { stem: 'Itraconazole 200mg', salt: 'Itraconazole', composition: 'Itraconazole Pellets 200mg', category: 'Dermatological / Skin Care', hsnCode: '30049099', gstRate: 12, baseMrp: 315, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Systemic Antifungal' },
  { stem: 'Fluconazole 150mg', salt: 'Fluconazole', composition: 'Fluconazole IP 150mg', category: 'Dermatological / Skin Care', hsnCode: '30049099', gstRate: 12, baseMrp: 34, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 2', therapeuticClass: 'Triazole Antifungal' },
  { stem: 'Terbinafine 250mg', salt: 'Terbinafine', composition: 'Terbinafine HCl IP 250mg', category: 'Dermatological / Skin Care', hsnCode: '30049099', gstRate: 12, baseMrp: 145, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 7', therapeuticClass: 'Dermatophyte Antifungal' },
  { stem: 'Albendazole 400mg', salt: 'Albendazole', composition: 'Albendazole IP 400mg Chewable', category: 'Gastrointestinal', hsnCode: '30049021', gstRate: 12, baseMrp: 14, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 1', therapeuticClass: 'Anthelmintic' },
  { stem: 'Tamsulosin 0.4mg + Dutasteride 0.5mg', salt: 'Tamsulosin + Dutasteride', composition: 'Tamsulosin HCl 0.4mg MR + Dutasteride 0.5mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 295, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Urology / BPH' },
  { stem: 'Sildenafil Citrate 50mg', salt: 'Sildenafil', composition: 'Sildenafil Citrate IP 50mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 135, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 4', therapeuticClass: 'Urology Vasodilator' },
  { stem: 'Betahistine 16mg', salt: 'Betahistine', composition: 'Betahistine Dihydrochloride IP 16mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 192, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Vertigo / Antihistamine' },
  { stem: 'Levetiracetam 500mg', salt: 'Levetiracetam', composition: 'Levetiracetam IP 500mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 158, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Antiepileptic' },
  { stem: 'Escitalopram 10mg', salt: 'Escitalopram', composition: 'Escitalopram Oxalate IP 10mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 98, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'SSRI Antidepressant' },
  { stem: 'Tranexamic Acid 500mg', salt: 'Tranexamic Acid', composition: 'Tranexamic Acid IP 500mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 215, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Antifibrinolytic' },
  { stem: 'Chymotrypsin + Trypsin', salt: 'Trypsin + Chymotrypsin', composition: 'Trypsin + Chymotrypsin 100,000 AU', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 315, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 20', therapeuticClass: 'Anti-edema Proteolytic Enzyme' },
  { stem: 'Allopurinol 100mg', salt: 'Allopurinol', composition: 'Allopurinol IP 100mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 38, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Anti-Gout' },
  { stem: 'Febuxostat 40mg', salt: 'Febuxostat', composition: 'Febuxostat 40mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 165, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Uric Acid Lowering' },
  { stem: 'Hydroxychloroquine 200mg', salt: 'Hydroxychloroquine', composition: 'Hydroxychloroquine Sulfate IP 200mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 72, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'DMARD Anti-inflammatory' },
  { stem: 'Domperidone 10mg + Paracetamol 500mg', salt: 'Domperidone + Paracetamol', composition: 'Domperidone 10mg + Paracetamol 500mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 48, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Migraine & Fever' }
];

// Additional Standard Pharma Formulations to reach 140+ clinical molecules cleanly
const EXTRA_MOLECULES: MoleculeSpec[] = [
  { stem: 'Amoxicillin 500mg + Dicloxacillin 500mg', salt: 'Amoxicillin + Dicloxacillin', composition: 'Amoxicillin 500mg + Dicloxacillin 500mg', category: 'Antibiotics', hsnCode: '30041010', gstRate: 12, baseMrp: 138, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Beta-lactam Antibiotic' },
  { stem: 'Cefixime 100mg DT', salt: 'Cefixime', composition: 'Cefixime 100mg Dispersible', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 72, schedule: 'Schedule H1', form: 'DT Tablet', pack: 'Strip of 10', therapeuticClass: 'Pediatric Cephalosporin' },
  { stem: 'Cefpodoxime 100mg DT', salt: 'Cefpodoxime', composition: 'Cefpodoxime Proxetil 100mg Dispersible', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 118, schedule: 'Schedule H1', form: 'DT Tablet', pack: 'Strip of 10', therapeuticClass: 'Pediatric Antibiotic' },
  { stem: 'Moxifloxacin 400mg', salt: 'Moxifloxacin', composition: 'Moxifloxacin HCl 400mg', category: 'Antibiotics', hsnCode: '30049099', gstRate: 12, baseMrp: 295, schedule: 'Schedule H1', form: 'Tablet', pack: 'Strip of 5', therapeuticClass: 'Respiratory Fluoroquinolone' },
  { stem: 'Cefadroxil 500mg', salt: 'Cefadroxil', composition: 'Cefadroxil IP 500mg', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 56, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: '1st Gen Cephalosporin' },
  { stem: 'Cephalexin 500mg', salt: 'Cephalexin', composition: 'Cephalexin IP 500mg', category: 'Antibiotics', hsnCode: '30042019', gstRate: 12, baseMrp: 155, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: '1st Gen Cephalosporin' },
  { stem: 'Erythromycin Stearate 500mg', salt: 'Erythromycin', composition: 'Erythromycin Stearate IP 500mg', category: 'Antibiotics', hsnCode: '30042020', gstRate: 12, baseMrp: 86, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Macrolide Antibiotic' },
  { stem: 'Ketorolac Tromethamine 10mg DT', salt: 'Ketorolac', composition: 'Ketorolac Tromethamine 10mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 112, schedule: 'Schedule H', form: 'DT Tablet', pack: 'Strip of 15', therapeuticClass: 'Dental / Acute Pain' },
  { stem: 'Piroxicam 20mg DT', salt: 'Piroxicam', composition: 'Piroxicam IP 20mg Dispersible', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 76, schedule: 'Schedule H', form: 'DT Tablet', pack: 'Strip of 15', therapeuticClass: 'NSAID Oxicam' },
  { stem: 'Lornoxicam 8mg + Paracetamol 325mg', salt: 'Lornoxicam + Paracetamol', composition: 'Lornoxicam 8mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 135, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'NSAID Analgesic' },
  { stem: 'Dexlansoprazole 30mg', salt: 'Dexlansoprazole', composition: 'Dexlansoprazole MR 30mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 215, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Dual-Release PPI' },
  { stem: 'Ilaprazole 10mg', salt: 'Ilaprazole', composition: 'Ilaprazole 10mg', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 195, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Proton Pump Inhibitor' },
  { stem: 'Saccharomyces Boulardii 250mg', salt: 'Saccharomyces Boulardii', composition: 'Saccharomyces Boulardii 250mg Lyophilized', category: 'Gastrointestinal', hsnCode: '30049099', gstRate: 12, baseMrp: 210, schedule: 'OTC', form: 'Capsule', pack: 'Strip of 10', therapeuticClass: 'Anti-diarrheal Yeast Probiotic' },
  { stem: 'Olmesartan Medoxomil 20mg', salt: 'Olmesartan', composition: 'Olmesartan Medoxomil IP 20mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 168, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'ARB Antihypertensive' },
  { stem: 'Olmesartan 40mg + Amlodipine 5mg', salt: 'Olmesartan + Amlodipine', composition: 'Olmesartan 40mg + Amlodipine 5mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 275, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Antihypertensive Combo' },
  { stem: 'Ramipril 5mg', salt: 'Ramipril', composition: 'Ramipril IP 5mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 145, schedule: 'Schedule H', form: 'Capsule', pack: 'Strip of 15', therapeuticClass: 'ACE Inhibitor' },
  { stem: 'Cilnidipine 10mg', salt: 'Cilnidipine', composition: 'Cilnidipine 10mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 132, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'L/N-Type CCB' },
  { stem: 'Nebivolol 5mg', salt: 'Nebivolol', composition: 'Nebivolol HCl IP 5mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 158, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Vasodilating Beta Blocker' },
  { stem: 'Carvedilol 6.25mg', salt: 'Carvedilol', composition: 'Carvedilol IP 6.25mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 72, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Alpha + Beta Blocker' },
  { stem: 'Spironolactone 25mg', salt: 'Spironolactone', composition: 'Spironolactone IP 25mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 36, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Potassium-Sparing Diuretic' },
  { stem: 'Atorvastatin 10mg + Fenofibrate 160mg', salt: 'Atorvastatin + Fenofibrate', composition: 'Atorvastatin 10mg + Fenofibrate 160mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 225, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Lipid + Triglyceride Lowering' },
  { stem: 'Rosuvastatin 10mg + Fenofibrate 160mg', salt: 'Rosuvastatin + Fenofibrate', composition: 'Rosuvastatin 10mg + Fenofibrate 160mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 265, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Dyslipidemia Combination' },
  { stem: 'Empagliflozin 10mg', salt: 'Empagliflozin', composition: 'Empagliflozin 10mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 12, baseMrp: 285, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Cardio-Renal SGLT2i' },
  { stem: 'Empagliflozin 25mg', salt: 'Empagliflozin', composition: 'Empagliflozin 25mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 12, baseMrp: 395, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'SGLT2 Inhibitor' },
  { stem: 'Linagliptin 5mg', salt: 'Linagliptin', composition: 'Linagliptin 5mg', category: 'Diabetic Care', hsnCode: '30049099', gstRate: 12, baseMrp: 225, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Renal-Safe DPP4i' },
  { stem: 'Hydroxyzine 25mg', salt: 'Hydroxyzine', composition: 'Hydroxyzine HCl IP 25mg', category: 'Dermatological / Skin Care', hsnCode: '30049099', gstRate: 12, baseMrp: 72, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Pruritus / Anti-allergic' },
  { stem: 'Prednisolone 10mg', salt: 'Prednisolone', composition: 'Prednisolone IP 10mg', category: 'Respiratory', hsnCode: '30043200', gstRate: 12, baseMrp: 24, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Glucocorticoid' },
  { stem: 'Dexamethasone 0.5mg', salt: 'Dexamethasone', composition: 'Dexamethasone IP 0.5mg', category: 'Respiratory', hsnCode: '30043200', gstRate: 12, baseMrp: 12, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 20', therapeuticClass: 'Steroid Anti-inflammatory' },
  { stem: 'Loratadine 10mg', salt: 'Loratadine', composition: 'Loratadine IP 10mg', category: 'Respiratory', hsnCode: '30049099', gstRate: 12, baseMrp: 65, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Non-Drowsy Antihistamine' },
  { stem: 'Biotin 10mg + Amino Acids', salt: 'Biotin + Zinc + Selenium', composition: 'Biotin 10mg + Acetylcysteine + Calcium Pantothenate', category: 'Vitamins & Minerals', hsnCode: '30045090', gstRate: 18, baseMrp: 295, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Hair & Skin Nutrition' },
  { stem: 'Glucosamine + Diacerein + MSM', salt: 'Glucosamine + Diacerein', composition: 'Glucosamine 750mg + Diacerein 50mg + MSM 250mg', category: 'Vitamins & Minerals', hsnCode: '30049099', gstRate: 18, baseMrp: 275, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Osteoarthritis Joint Care' },
  { stem: 'Vitamin K2-7 + Calcitriol + Calcium Citrate', salt: 'Calcium Citrate + Calcitriol + K2-7', composition: 'Calcium Citrate Maleate 1000mg + Calcitriol 0.25mcg + K2-7', category: 'Vitamins & Minerals', hsnCode: '30045090', gstRate: 12, baseMrp: 265, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Bone Density Support' },
  { stem: 'Zinc Acetate 50mg', salt: 'Zinc Acetate', composition: 'Elemental Zinc 50mg', category: 'Vitamins & Minerals', hsnCode: '30049099', gstRate: 12, baseMrp: 48, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Mineral Immunity Supplement' },
  { stem: 'Melatonin 3mg', salt: 'Melatonin', composition: 'Melatonin 3mg Sleep Support', category: 'Vitamins & Minerals', hsnCode: '30049099', gstRate: 18, baseMrp: 145, schedule: 'OTC', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Sleep Cycle Regulator' },
  { stem: 'Amitriptyline 10mg', salt: 'Amitriptyline', composition: 'Amitriptyline HCl IP 10mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 42, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Neuropathic / Migraine Prophylaxis' },
  { stem: 'Nortriptyline 10mg + Pregabalin 75mg', salt: 'Pregabalin + Nortriptyline', composition: 'Pregabalin 75mg + Nortriptyline 10mg', category: 'Vitamins & Minerals', hsnCode: '30049099', gstRate: 12, baseMrp: 235, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Nerve Pain' },
  { stem: 'Flunarizine 10mg', salt: 'Flunarizine', composition: 'Flunarizine Dihydrochloride IP 10mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 68, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Migraine Prevention' },
  { stem: 'Propranolol 40mg', salt: 'Propranolol', composition: 'Propranolol HCl IP 40mg', category: 'Cardiovascular', hsnCode: '30049099', gstRate: 12, baseMrp: 44, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 15', therapeuticClass: 'Non-Selective Beta Blocker' },
  { stem: 'Azathioprine 50mg', salt: 'Azathioprine', composition: 'Azathioprine IP 50mg', category: 'Analgesics & Antipyretics', hsnCode: '30049099', gstRate: 12, baseMrp: 155, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Immunosuppressant' },
  { stem: 'Norethisterone 5mg', salt: 'Norethisterone', composition: 'Norethisterone Acetate IP 5mg', category: 'Sanitary Pads & Hygiene', hsnCode: '30043990', gstRate: 12, baseMrp: 72, schedule: 'Schedule H', form: 'Tablet', pack: 'Strip of 10', therapeuticClass: 'Gynecological Hormone' }
];

const ALL_TABLET_MOLECULES: MoleculeSpec[] = [...CORE_TABLET_MOLECULES, ...EXTRA_MOLECULES];

const STANDARD_COMPANIES = [
  { name: 'Cipla Ltd', tag: 'Cipla' },
  { name: 'Sun Pharmaceutical Industries Ltd', tag: 'Sun Pharma' },
  { name: 'Alkem Laboratories Ltd', tag: 'Alkem' },
  { name: 'Mankind Pharma Ltd', tag: 'Mankind' },
  { name: 'Abbott India Ltd', tag: 'Abbott' },
  { name: 'Lupin Limited', tag: 'Lupin' },
  { name: "Dr. Reddy's Laboratories", tag: "Dr Reddy's" },
  { name: 'Torrent Pharmaceuticals Ltd', tag: 'Torrent' },
  { name: 'Zydus Lifesciences Ltd', tag: 'Zydus' },
  { name: 'Intas Pharmaceuticals Ltd', tag: 'Intas' },
  { name: 'Glenmark Pharmaceuticals Ltd', tag: 'Glenmark' },
  { name: 'Macleods Pharmaceuticals Ltd', tag: 'Macleods' },
  { name: 'Aristo Pharmaceuticals Pvt Ltd', tag: 'Aristo' },
  { name: 'Micro Labs Limited', tag: 'Micro Labs' },
  { name: 'Alembic Pharmaceuticals Ltd', tag: 'Alembic' },
  { name: 'Ipca Laboratories Ltd', tag: 'Ipca' },
  { name: 'USV Private Limited', tag: 'USV' },
  { name: 'Emcure Pharmaceuticals Ltd', tag: 'Emcure' },
  { name: 'Hetero Healthcare Ltd', tag: 'Hetero' },
  { name: 'FDC Limited', tag: 'FDC' },
  { name: 'Wockhardt Limited', tag: 'Wockhardt' },
  { name: 'Cadila Pharmaceuticals Ltd', tag: 'Cadila' },
  { name: 'Unichem Laboratories Ltd', tag: 'Unichem' },
  { name: 'Eris Lifesciences Ltd', tag: 'Eris' },
  { name: 'Corona Remedies Pvt Ltd', tag: 'Corona' },
  { name: 'Blue Cross Laboratories', tag: 'Blue Cross' },
  { name: 'GlaxoSmithKline Pharmaceuticals Ltd', tag: 'GSK' },
  { name: 'Pfizer India Ltd', tag: 'Pfizer' },
  { name: 'Sanofi India Ltd', tag: 'Sanofi' },
  { name: 'AstraZeneca Pharma India', tag: 'AstraZeneca' },
  { name: 'Indoco Remedies Ltd', tag: 'Indoco' },
  { name: 'J.B. Chemicals & Pharma', tag: 'JB Pharma' },
  { name: 'Ajanta Pharma Ltd', tag: 'Ajanta' },
  { name: 'Biocon Limited', tag: 'Biocon' },
  { name: 'Natco Pharma Ltd', tag: 'Natco' },
  { name: 'Piramal Pharma Ltd', tag: 'Piramal' }
];

const GENERIC_DIVISIONS = [
  { name: 'PMBJP Jan Aushadhi Kendra', tag: 'Jan Aushadhi Generic' },
  { name: 'Zeelab Pharmacy Generic', tag: 'Zeelab Generic' },
  { name: 'DavaIndia Generic Pharmacy', tag: 'DavaIndia Generic' },
  { name: 'Cipla Generic Division', tag: 'Cipla Generic' },
  { name: 'Mankind Ethical Generic', tag: 'Mankind Generic' },
  { name: 'Alkem Generic Care', tag: 'Alkem Generic' },
  { name: 'Zydus Generic Division', tag: 'Zydus Generic' },
  { name: 'MedPlus Generic Division', tag: 'MedPlus Generic' },
  { name: 'Genericart Medicine', tag: 'Genericart' },
  { name: 'StayHappi Generic Pharma', tag: 'StayHappi Generic' },
  { name: 'Sun Pharma Generic', tag: 'Sun Generic' },
  { name: 'Lupin Generic Care', tag: 'Lupin Generic' },
  { name: "Dr. Reddy's Generic Care", tag: 'Reddy Generic' },
  { name: 'Torrent Generic Care', tag: 'Torrent Generic' },
  { name: 'Glenmark Generic', tag: 'Glenmark Generic' },
  { name: 'Aristo Generic Division', tag: 'Aristo Generic' },
  { name: 'Abbott Generic Formulations', tag: 'Abbott Generic' },
  { name: 'Macleods Generic Care', tag: 'Macleods Generic' },
  { name: 'Ipca Generic Care', tag: 'Ipca Generic' },
  { name: 'Micro Labs Generic', tag: 'Micro Generic' },
  { name: 'USV Generic Care', tag: 'USV Generic' },
  { name: 'Intas Generic Care', tag: 'Intas Generic' },
  { name: 'Hetero Generic Care', tag: 'Hetero Generic' },
  { name: 'Cadila Generic Care', tag: 'Cadila Generic' },
  { name: 'Alembic Generic Care', tag: 'Alembic Generic' },
  { name: 'Emcure Generic Care', tag: 'Emcure Generic' },
  { name: 'FDC Generic Care', tag: 'FDC Generic' },
  { name: 'Unichem Generic Care', tag: 'Unichem Generic' },
  { name: 'Wockhardt Generic', tag: 'Wockhardt Generic' },
  { name: 'DavaDost Generic Labs', tag: 'DavaDost Generic' },
  { name: 'SayaCare Generic India', tag: 'SayaCare Generic' }
];

interface LiquidSpec {
  stem: string;
  salt: string;
  category: string;
  mrp: number;
  schedule: 'OTC' | 'Schedule H';
  hsnCode: string;
  gstRate: number;
  pack: string;
}

const SYRUP_FORMULATIONS: LiquidSpec[] = [
  { stem: 'Dextromethorphan + CPM + Phenylephrine Cough Syrup', salt: 'Dextromethorphan + CPM + Phenylephrine', category: 'Respiratory', mrp: 128, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '100ml Bottle' },
  { stem: 'Ambroxol + Guaifenesin + Terbutaline Expectorant Syrup', salt: 'Ambroxol + Terbutaline + Guaifenesin', category: 'Respiratory', mrp: 135, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '100ml Bottle' },
  { stem: 'Levosalbutamol + Ambroxol + Guaifenesin LS Syrup', salt: 'Levosalbutamol + Ambroxol + Guaifenesin', category: 'Respiratory', mrp: 142, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '100ml Bottle' },
  { stem: 'Diphenhydramine + Ammonium Chloride Cough Formula', salt: 'Diphenhydramine + Ammonium Chloride', category: 'Respiratory', mrp: 145, schedule: 'OTC', hsnCode: '30049099', gstRate: 12, pack: '150ml Bottle' },
  { stem: 'Chlorpheniramine + Codeine Phosphate Cough Linctus', salt: 'CPM + Codeine', category: 'Respiratory', mrp: 158, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '100ml Bottle' },
  { stem: 'Ayurvedic Honey Tulsi Adulsa Cough Syrup', salt: 'Tulsi + Vasaka + Mulethi + Honey', category: 'Ayurvedic & Herbal', mrp: 115, schedule: 'OTC', hsnCode: '30049011', gstRate: 12, pack: '100ml Bottle' },
  { stem: 'Paracetamol 250mg Paediatric Oral Suspension', salt: 'Paracetamol 250mg/5ml', category: 'Analgesics & Antipyretics', mrp: 52, schedule: 'OTC', hsnCode: '30049060', gstRate: 12, pack: '60ml Bottle' },
  { stem: 'Mefenamic Acid + Paracetamol Paediatric Suspension', salt: 'Mefenamic Acid + Paracetamol', category: 'Analgesics & Antipyretics', mrp: 68, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '60ml Bottle' },
  { stem: 'Ibuprofen + Paracetamol Oral Suspension', salt: 'Ibuprofen + Paracetamol', category: 'Analgesics & Antipyretics', mrp: 56, schedule: 'OTC', hsnCode: '30049099', gstRate: 12, pack: '60ml Bottle' },
  { stem: 'Amoxicillin + Clavulanate Dry Syrup', salt: 'Amoxicillin + Clavulanic Acid', category: 'Antibiotics', hsnCode: '30041010', gstRate: 12, mrp: 72, schedule: 'Schedule H', pack: '30ml Bottle' },
  { stem: 'Azithromycin 200mg/5ml Oral Suspension', salt: 'Azithromycin', category: 'Antibiotics', mrp: 64, schedule: 'Schedule H', hsnCode: '30042099', gstRate: 12, pack: '15ml Bottle' },
  { stem: 'Cefixime 50mg/5ml Paediatric Dry Syrup', salt: 'Cefixime', category: 'Antibiotics', mrp: 58, schedule: 'Schedule H', hsnCode: '30042019', gstRate: 12, pack: '30ml Bottle' },
  { stem: 'Cefpodoxime 50mg/5ml Oral Suspension', salt: 'Cefpodoxime', category: 'Antibiotics', mrp: 98, schedule: 'Schedule H', hsnCode: '30042019', gstRate: 12, pack: '30ml Bottle' },
  { stem: 'Ofloxacin + Metronidazole Paediatric Suspension', salt: 'Ofloxacin + Metronidazole', category: 'Antibiotics', mrp: 68, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '60ml Bottle' },
  { stem: 'Magaldrate + Simethicone Mint Antacid Gel', salt: 'Magaldrate + Simethicone', category: 'Gastrointestinal', mrp: 165, schedule: 'OTC', hsnCode: '30049099', gstRate: 12, pack: '200ml Bottle' },
  { stem: 'Oxetacaine + Aluminium + Magnesium Antacid Gel', salt: 'Oxetacaine + Al(OH)3 + Mg(OH)2', category: 'Gastrointestinal', mrp: 198, schedule: 'OTC', hsnCode: '30049099', gstRate: 12, pack: '200ml Bottle' },
  { stem: 'Sucralfate + Oxetacaine Sugar Free Suspension', salt: 'Sucralfate + Oxetacaine', category: 'Gastrointestinal', mrp: 245, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '200ml Bottle' },
  { stem: 'Liquid Paraffin + Milk of Magnesia + Sodium Picosulfate', salt: 'Cremaffin / Laxative Emulsion', category: 'Gastrointestinal', mrp: 225, schedule: 'OTC', hsnCode: '30049099', gstRate: 12, pack: '200ml Bottle' },
  { stem: 'Lactulose 10g/15ml Oral Solution', salt: 'Lactulose', category: 'Gastrointestinal', mrp: 248, schedule: 'OTC', hsnCode: '30049099', gstRate: 12, pack: '200ml Bottle' },
  { stem: 'Disodium Hydrogen Citrate Alkalizer Syrup', salt: 'Disodium Hydrogen Citrate', category: 'Gastrointestinal', mrp: 122, schedule: 'OTC', hsnCode: '30049099', gstRate: 12, pack: '100ml Bottle' },
  { stem: 'Alpha Amylase + Papain Digestive Enzyme Syrup', salt: 'Diastase + Pepsin / Papain', category: 'Gastrointestinal', mrp: 145, schedule: 'OTC', hsnCode: '30049099', gstRate: 12, pack: '200ml Bottle' },
  { stem: 'Ferric Ammonium Citrate + B12 + Folic Iron Syrup', salt: 'Iron + Folic Acid + Vitamin B12', category: 'Vitamins & Minerals', mrp: 175, schedule: 'OTC', hsnCode: '30045090', gstRate: 12, pack: '200ml Bottle' },
  { stem: 'Lycopene + Multivitamin + Zinc Antioxidant Tonic', salt: 'Lycopene + Multivitamins + Zinc', category: 'Vitamins & Minerals', mrp: 195, schedule: 'OTC', hsnCode: '30045090', gstRate: 18, pack: '200ml Bottle' },
  { stem: 'Cyproheptadine + Tricholine Citrate Appetite Syrup', salt: 'Cyproheptadine + Tricholine', category: 'Vitamins & Minerals', mrp: 148, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '200ml Bottle' },
  { stem: 'Silymarin + B-Complex Liver Tonic Syrup', salt: 'Silymarin + B-Complex', category: 'Ayurvedic & Herbal', mrp: 215, schedule: 'OTC', hsnCode: '30049011', gstRate: 12, pack: '200ml Bottle' },
  { stem: 'Calcium + Phosphorus + Vitamin D3 Suspension', salt: 'Calcium + Vitamin D3', category: 'Vitamins & Minerals', mrp: 165, schedule: 'OTC', hsnCode: '30045090', gstRate: 12, pack: '200ml Bottle' },
  { stem: 'Montelukast + Levocetirizine Kids Syrup', salt: 'Montelukast + Levocetirizine', category: 'Respiratory', mrp: 108, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '60ml Bottle' },
  { stem: 'Cetirizine 5mg/5ml Paediatric Syrup', salt: 'Cetirizine', category: 'Respiratory', mrp: 48, schedule: 'OTC', hsnCode: '30049099', gstRate: 12, pack: '60ml Bottle' },
  { stem: 'Ondansetron 2mg/5ml Oral Syrup', salt: 'Ondansetron', category: 'Gastrointestinal', mrp: 44, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '30ml Bottle' },
  { stem: 'Albendazole 400mg/10ml Deworming Suspension', salt: 'Albendazole', category: 'Gastrointestinal', mrp: 22, schedule: 'Schedule H', hsnCode: '30049021', gstRate: 12, pack: '10ml Bottle' },
  { stem: 'Zinc Sulphate 20mg/5ml Paediatric Drops', salt: 'Zinc Sulphate', category: 'Vitamins & Minerals', mrp: 48, schedule: 'OTC', hsnCode: '30049099', gstRate: 12, pack: '60ml Bottle' },
  { stem: 'Multivitamin + Lysine Infant Oral Drops', salt: 'Multivitamin + Lysine', category: 'Baby Care & Diapers', mrp: 86, schedule: 'OTC', hsnCode: '30045090', gstRate: 12, pack: '15ml Dropper' },
  { stem: 'Vitamin D3 800 IU Paediatric Oral Drops', salt: 'Cholecalciferol Drops', category: 'Baby Care & Diapers', mrp: 96, schedule: 'OTC', hsnCode: '30045090', gstRate: 12, pack: '30ml Dropper' },
  { stem: 'Potassium Chloride Oral Liquid', salt: 'Potassium Chloride', category: 'Cardiovascular', mrp: 112, schedule: 'Schedule H', hsnCode: '30049099', gstRate: 12, pack: '200ml Bottle' }
];

const CURATED_MEDICAL_AND_FMCG: Array<{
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
  productType: DefaultCatalogItem['productType'];
  unit: string;
}> = [
  // Flagship Branded & Generic Tablets / Syrups
  { name: 'Augmentin 625 Duo Tablet', genericName: 'Amoxicillin and Potassium Clavulanate Tablets IP', brand: 'Augmentin', manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd', composition: 'Amoxicillin 500mg + Clavulanic Acid 125mg', category: 'Antibiotics', salt: 'Amoxicillin + Potassium Clavulanate', hsnCode: '30041010', gstRate: 12, mrp: 223.5, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 10' },
  { name: 'Pan-D Capsule', genericName: 'Pantoprazole + Domperidone Capsules IP', brand: 'Pan-D', manufacturer: 'Alkem Laboratories Ltd', composition: 'Pantoprazole 40mg + Domperidone 30mg SR', category: 'Gastrointestinal', salt: 'Pantoprazole + Domperidone', hsnCode: '30049099', gstRate: 12, mrp: 199.0, prescriptionCategory: 'Schedule H', dosageForm: 'Capsule', productType: 'Standard', unit: 'Strip of 15' },
  { name: 'Dolo 650 Tablet', genericName: 'Paracetamol Tablets IP 650mg', brand: 'Dolo', manufacturer: 'Micro Labs Limited', composition: 'Paracetamol 650mg', category: 'Analgesics & Antipyretics', salt: 'Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 33.6, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 15' },
  { name: 'Azithral 500 Tablet', genericName: 'Azithromycin Tablets IP 500mg', brand: 'Azithral', manufacturer: 'Alembic Pharmaceuticals Ltd', composition: 'Azithromycin 500mg', category: 'Antibiotics', salt: 'Azithromycin', hsnCode: '30042099', gstRate: 12, mrp: 132.0, prescriptionCategory: 'Schedule H1', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 5' },
  { name: 'Telma 40 Tablet', genericName: 'Telmisartan Tablets IP 40mg', brand: 'Telma', manufacturer: 'Glenmark Pharmaceuticals Ltd', composition: 'Telmisartan 40mg', category: 'Cardiovascular', salt: 'Telmisartan', hsnCode: '30049099', gstRate: 12, mrp: 220.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 15' },
  { name: 'Glycomet-GP 2 Tablet', genericName: 'Glimepiride 2mg + Metformin 500mg SR', brand: 'Glycomet-GP', manufacturer: 'USV Private Limited', composition: 'Glimepiride 2mg + Metformin 500mg SR', category: 'Diabetic Care', salt: 'Glimepiride + Metformin', hsnCode: '30049099', gstRate: 5, mrp: 145.0, prescriptionCategory: 'Schedule H', dosageForm: 'SR Tablet', productType: 'Standard', unit: 'Strip of 15' },
  { name: 'Montair-LC Tablet', genericName: 'Montelukast + Levocetirizine Tablets IP', brand: 'Montair-LC', manufacturer: 'Cipla Ltd', composition: 'Montelukast 10mg + Levocetirizine 5mg', category: 'Respiratory', salt: 'Montelukast + Levocetirizine', hsnCode: '30049099', gstRate: 12, mrp: 210.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 10' },
  { name: 'Shelcal 500 Tablet', genericName: 'Calcium and Vitamin D3 Tablets IP', brand: 'Shelcal', manufacturer: 'Torrent Pharmaceuticals Ltd', composition: 'Calcium Carbonate 1250mg + Vitamin D3 250 IU', category: 'Vitamins & Minerals', salt: 'Calcium + Vitamin D3', hsnCode: '30045090', gstRate: 12, mrp: 131.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 15' },
  { name: 'Asthalin Inhaler 100mcg', genericName: 'Salbutamol Inhalation Aerosol IP', brand: 'Asthalin', manufacturer: 'Cipla Ltd', composition: 'Salbutamol 100mcg per actuation (200 MDI doses)', category: 'Respiratory', salt: 'Salbutamol', hsnCode: '30049099', gstRate: 12, mrp: 165.0, prescriptionCategory: 'Schedule H', dosageForm: 'Inhaler', productType: 'Standard', unit: 'Inhaler Canister' },
  { name: 'Calpol 650+ Tablet', genericName: 'Paracetamol Tablets IP 650mg', brand: 'Calpol', manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd', composition: 'Paracetamol 650mg', category: 'Analgesics & Antipyretics', salt: 'Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 34.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 15' },
  { name: 'Crocin Advance 500mg Tablet', genericName: 'Paracetamol 500mg Fast Release', brand: 'Crocin', manufacturer: 'Haleon / GSK Consumer', composition: 'Paracetamol 500mg Optizorb', category: 'Analgesics & Antipyretics', salt: 'Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 24.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 20' },
  { name: 'Combiflam Tablet', genericName: 'Ibuprofen + Paracetamol Tablets IP', brand: 'Combiflam', manufacturer: 'Sanofi India Ltd', composition: 'Ibuprofen 400mg + Paracetamol 325mg', category: 'Analgesics & Antipyretics', salt: 'Ibuprofen + Paracetamol', hsnCode: '30049060', gstRate: 12, mrp: 48.5, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 20' },
  { name: 'Zerodol-SP Tablet', genericName: 'Aceclofenac + Paracetamol + Serratiopeptidase', brand: 'Zerodol', manufacturer: 'Ipca Laboratories Ltd', composition: 'Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg', category: 'Analgesics & Antipyretics', salt: 'Aceclofenac + Paracetamol + Serratiopeptidase', hsnCode: '30049060', gstRate: 12, mrp: 128.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 10' },
  { name: 'Saridon Headache Tablet', genericName: 'Propyphenazone + Paracetamol + Caffeine', brand: 'Saridon', manufacturer: 'Bayer Zydus Pharma', composition: 'Paracetamol 250mg + Propyphenazone 150mg + Caffeine 50mg', category: 'Analgesics & Antipyretics', salt: 'Paracetamol + Caffeine', hsnCode: '30049060', gstRate: 12, mrp: 45.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 10' },
  { name: 'Disprin Regular Soluble Tablet', genericName: 'Aspirin Soluble Tablets', brand: 'Disprin', manufacturer: 'Reckitt Benckiser Healthcare', composition: 'Aspirin 350mg Effervescent', category: 'Analgesics & Antipyretics', salt: 'Aspirin', hsnCode: '30049060', gstRate: 12, mrp: 15.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 10' },
  { name: 'Sinarest New Tablet', genericName: 'Paracetamol + Phenylephrine + CPM', brand: 'Sinarest', manufacturer: 'Centaur Pharmaceuticals', composition: 'Paracetamol 500mg + Phenylephrine 10mg + CPM 2mg', category: 'Respiratory', salt: 'Paracetamol + CPM + Phenylephrine', hsnCode: '30049099', gstRate: 12, mrp: 68.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 15' },
  { name: 'D-Cold Total Tablet', genericName: 'Paracetamol + Phenylephrine + Caffeine + CPM', brand: 'D-Cold Total', manufacturer: 'Reckitt Benckiser Healthcare', composition: 'Paracetamol 500mg + Phenylephrine 10mg + Caffeine 30mg', category: 'Respiratory', salt: 'Paracetamol + Caffeine + Phenylephrine', hsnCode: '30049099', gstRate: 12, mrp: 58.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 12' },
  { name: 'Vicks Action 500 Advanced Tablet', genericName: 'Paracetamol + Phenylephrine + Caffeine', brand: 'Vicks', manufacturer: 'Procter & Gamble Health', composition: 'Paracetamol 500mg + Phenylephrine 10mg + Caffeine 32mg', category: 'Respiratory', salt: 'Paracetamol + Phenylephrine', hsnCode: '30049099', gstRate: 12, mrp: 62.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 10' },
  { name: 'Meftal-Spas Tablet', genericName: 'Mefenamic Acid + Dicyclomine HCl', brand: 'Meftal-Spas', manufacturer: 'Blue Cross Laboratories', composition: 'Mefenamic Acid 250mg + Dicyclomine 10mg', category: 'Gastrointestinal', salt: 'Mefenamic Acid + Dicyclomine', hsnCode: '30049099', gstRate: 12, mrp: 56.0, prescriptionCategory: 'Schedule H', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 10' },
  { name: 'Neurobion Forte Tablet', genericName: 'Vitamin B-Complex + B12 Supplement', brand: 'Neurobion', manufacturer: 'Procter & Gamble Health', composition: 'Vit B1 + B2 + B3 + B5 + B6 + B12', category: 'Vitamins & Minerals', salt: 'Vitamin B-Complex + Mecobalamin', hsnCode: '30045090', gstRate: 12, mrp: 44.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 30' },
  { name: 'Becosules Capsules', genericName: 'B-Complex Forte with Vitamin C', brand: 'Becosules', manufacturer: 'Pfizer India Ltd', composition: 'B-Complex + Ascorbic Acid 150mg', category: 'Vitamins & Minerals', salt: 'Vitamin B-Complex + C', hsnCode: '30045090', gstRate: 12, mrp: 56.0, prescriptionCategory: 'OTC', dosageForm: 'Capsule', productType: 'Standard', unit: 'Strip of 20' },
  { name: 'Limcee Chewable 500mg Orange Tablet', genericName: 'Ascorbic Acid Chewable Tablets', brand: 'Limcee', manufacturer: 'Abbott India Ltd', composition: 'Vitamin C 500mg', category: 'Vitamins & Minerals', salt: 'Vitamin C', hsnCode: '30045034', gstRate: 12, mrp: 27.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 15' },
  { name: 'Zincovit Multivitamin Tablet', genericName: 'Multivitamin + Multiminerals + Grape Seed Extract', brand: 'Zincovit', manufacturer: 'Apex Laboratories', composition: 'Zinc + Vitamins A/B/C/D3/E + Grape Seed', category: 'Vitamins & Minerals', salt: 'Multivitamin + Zinc', hsnCode: '30045090', gstRate: 18, mrp: 110.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'Standard', unit: 'Strip of 15' },
  { name: 'Evion 400 Capsule', genericName: 'Tocopheryl Acetate IP 400mg', brand: 'Evion', manufacturer: 'Procter & Gamble Health', composition: 'Vitamin E 400mg', category: 'Vitamins & Minerals', salt: 'Vitamin E', hsnCode: '30045035', gstRate: 12, mrp: 42.0, prescriptionCategory: 'OTC', dosageForm: 'Capsule', productType: 'Standard', unit: 'Strip of 10' },
  { name: 'Pudin Hara Pearls Softgel', genericName: 'Mint Oil + Spearmint Ayurvedic Digestive', brand: 'Pudin Hara', manufacturer: 'Dabur India Ltd', composition: 'Pudina Satva 180mg', category: 'Ayurvedic & Herbal', salt: 'Mentha Piperita', hsnCode: '30049011', gstRate: 12, mrp: 30.0, prescriptionCategory: 'OTC', dosageForm: 'Capsule', productType: 'Standard', unit: 'Strip of 10' },
  { name: 'Hajmola Regular Chewable Tablet (Bottle)', genericName: 'Digestive Ayurvedic Churna Tablet', brand: 'Hajmola', manufacturer: 'Dabur India Ltd', composition: 'Kala Namak + Kali Mirch + Jeera', category: 'Ayurvedic & Herbal', salt: 'Ayurvedic Digestive', hsnCode: '30049011', gstRate: 12, mrp: 65.0, prescriptionCategory: 'OTC', dosageForm: 'Tablet', productType: 'FMCG', unit: 'Bottle of 120' },
  { name: 'ENO Lemon Antacid Sachet', genericName: 'Sodium Bicarbonate + Citric Acid', brand: 'ENO', manufacturer: 'Haleon / GSK Consumer', composition: 'Svarjiksara 2.91g + Nimbukamlam 2.04g', category: 'Gastrointestinal', salt: 'Fruit Salt', hsnCode: '30049099', gstRate: 12, mrp: 10.0, prescriptionCategory: 'OTC', dosageForm: 'Sachet', productType: 'FMCG', unit: '5g Sachet' },

  // Flagship Syrups
  { name: 'Benadryl Cough Formula Syrup 150ml', genericName: 'Diphenhydramine + Ammonium Chloride + Sodium Citrate', brand: 'Benadryl', manufacturer: 'JNTL Consumer Health (Johnson & Johnson)', composition: 'Diphenhydramine 14.08mg + Ammonium Chloride 138mg/5ml', category: 'Respiratory', salt: 'Diphenhydramine', hsnCode: '30049099', gstRate: 12, mrp: 155.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '150ml Bottle' },
  { name: 'Ascoril LS Syrup 100ml', genericName: 'Levosalbutamol + Ambroxol + Guaifenesin Syrup', brand: 'Ascoril', manufacturer: 'Glenmark Pharmaceuticals Ltd', composition: 'Ambroxol 30mg + Levosalbutamol 1mg + Guaiphenesin 50mg/5ml', category: 'Respiratory', salt: 'Levosalbutamol + Ambroxol', hsnCode: '30049099', gstRate: 12, mrp: 138.0, prescriptionCategory: 'Schedule H', dosageForm: 'Syrup', productType: 'Syrup', unit: '100ml Bottle' },
  { name: 'Ascoril D Plus Sugar Free Syrup 100ml', genericName: 'Dextromethorphan + Phenylephrine + CPM', brand: 'Ascoril D', manufacturer: 'Glenmark Pharmaceuticals Ltd', composition: 'Dextromethorphan 10mg + Phenylephrine 5mg + CPM 2mg', category: 'Respiratory', salt: 'Dextromethorphan + CPM', hsnCode: '30049099', gstRate: 12, mrp: 144.0, prescriptionCategory: 'Schedule H', dosageForm: 'Syrup', productType: 'Syrup', unit: '100ml Bottle' },
  { name: 'Grilinctus Cough Syrup 100ml', genericName: 'Dextromethorphan + CPM + Guaifenesin + Ammonium Chloride', brand: 'Grilinctus', manufacturer: 'Franco-Indian Pharmaceuticals', composition: 'Dextromethorphan 5mg + CPM 2.5mg/5ml', category: 'Respiratory', salt: 'Dextromethorphan + CPM', hsnCode: '30049099', gstRate: 12, mrp: 136.0, prescriptionCategory: 'Schedule H', dosageForm: 'Syrup', productType: 'Syrup', unit: '100ml Bottle' },
  { name: 'Alex Sugar Free Cough Syrup 100ml', genericName: 'Dextromethorphan + Phenylephrine + CPM', brand: 'Alex', manufacturer: 'Glenmark Pharmaceuticals Ltd', composition: 'Dextromethorphan 10mg + CPM 2mg + Phenylephrine 5mg', category: 'Respiratory', salt: 'Dextromethorphan + Phenylephrine', hsnCode: '30049099', gstRate: 12, mrp: 148.0, prescriptionCategory: 'Schedule H', dosageForm: 'Syrup', productType: 'Syrup', unit: '100ml Bottle' },
  { name: 'Digene Antacid Acidity & Gas Relief Gel Mint 200ml', genericName: 'Magnesium Hydroxide + Simethicone + Sodium Carboxymethylcellulose', brand: 'Digene', manufacturer: 'Abbott India Ltd', composition: 'Dried Aluminium Hydroxide + Magnesium Hydroxide + Simethicone', category: 'Gastrointestinal', salt: 'Antacid Gel Mint', hsnCode: '30049099', gstRate: 12, mrp: 174.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '200ml Bottle' },
  { name: 'Digene Antacid Gel Mint 450ml Jumbo', genericName: 'Magnesium Hydroxide + Simethicone Antacid Liquid', brand: 'Digene', manufacturer: 'Abbott India Ltd', composition: 'Dried Aluminium Hydroxide + Magnesium Hydroxide + Simethicone', category: 'Gastrointestinal', salt: 'Antacid Gel Mint', hsnCode: '30049099', gstRate: 12, mrp: 299.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '450ml Bottle' },
  { name: 'Cremaffin Plus Sugar Free Syrup 225ml', genericName: 'Liquid Paraffin + Milk of Magnesia + Sodium Picosulfate', brand: 'Cremaffin', manufacturer: 'Abbott India Ltd', composition: 'Liquid Paraffin + Mg(OH)2 + Sodium Picosulfate', category: 'Gastrointestinal', salt: 'Cremaffin Laxative', hsnCode: '30049099', gstRate: 12, mrp: 315.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '225ml Bottle' },
  { name: 'Dexorange Iron + Vitamin B12 + Folic Acid Syrup 200ml', genericName: 'Ferric Ammonium Citrate + Cyanocobalamin + Folic Acid', brand: 'Dexorange', manufacturer: 'Franco-Indian Pharmaceuticals', composition: 'Ferric Ammonium Citrate 160mg + Folic Acid 0.5mg + B12', category: 'Vitamins & Minerals', salt: 'Iron Hematinic Tonic', hsnCode: '30045090', gstRate: 12, mrp: 185.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '200ml Bottle' },
  { name: 'Himalaya Liv.52 Syrup 200ml', genericName: 'Ayurvedic Hepatoprotective Herbal Syrup', brand: 'Liv.52', manufacturer: 'Himalaya Wellness Company', composition: 'Himsra + Kasani + Kakamachi Herbal Blend', category: 'Ayurvedic & Herbal', salt: 'Herbal Liver Tonic', hsnCode: '30049011', gstRate: 12, mrp: 195.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '200ml Bottle' },
  { name: 'Himalaya Koflet Cough Syrup 100ml', genericName: 'Herbal Honey Tulsi Cough Formula', brand: 'Koflet', manufacturer: 'Himalaya Wellness Company', composition: 'Madhu + Tulsi + Vasaka + Yashtimadhu', category: 'Ayurvedic & Herbal', salt: 'Herbal Cough Syrup', hsnCode: '30049011', gstRate: 12, mrp: 118.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '100ml Bottle' },
  { name: 'Dabur Honitus Herbal Cough Remedy 100ml', genericName: 'Ayurvedic Tulsi Mulethi Honey Syrup', brand: 'Honitus', manufacturer: 'Dabur India Ltd', composition: 'Tulsi + Mulethi + Banapsha + Honey', category: 'Ayurvedic & Herbal', salt: 'Honey Cough Syrup', hsnCode: '30049011', gstRate: 12, mrp: 115.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '100ml Bottle' },
  { name: 'Zandu Pancharishta Digestive Tonic 450ml', genericName: 'Ayurvedic Digestive Tonic', brand: 'Zandu', manufacturer: 'Emami Ltd (Zandu Care)', composition: 'Draksha + Kumari + Dashmoola + Triphala', category: 'Ayurvedic & Herbal', salt: 'Ayurvedic Digestion', hsnCode: '30049011', gstRate: 12, mrp: 175.0, prescriptionCategory: 'OTC', dosageForm: 'Syrup', productType: 'Syrup', unit: '450ml Bottle' },

  // Cosmetics, Beauty, Skin & Face Care
  { name: 'Nivea Soft Light Moisturizing Cream 100ml', genericName: 'Vitamin E + Jojoba Oil Moisturizer', brand: 'Nivea', manufacturer: 'Beiersdorf / Nivea India', composition: 'Vitamin E + Jojoba Oil Water-based Cream', category: 'Cosmetics & Beauty', salt: 'Moisturizer Cream', hsnCode: '33049990', gstRate: 18, mrp: 245.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '100ml Jar' },
  { name: 'Nivea Body Milk Nourishing Lotion 200ml', genericName: 'Almond Oil Deep Moisture Body Lotion', brand: 'Nivea', manufacturer: 'Beiersdorf / Nivea India', composition: 'Almond Oil + Vitamin E Deep Serum', category: 'Cosmetics & Beauty', salt: 'Body Lotion', hsnCode: '33049990', gstRate: 18, mrp: 280.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '200ml Bottle' },
  { name: 'Lakme Sun Expert SPF 50 PA+++ Sunscreen 50ml', genericName: 'Broad Spectrum UV Shield Matte Gel Sunscreen', brand: 'Lakme', manufacturer: 'Hindustan Unilever Ltd', composition: 'SPF 50 + Lemongrass + Cucumber Extract', category: 'Cosmetics & Beauty', salt: 'Sunscreen SPF 50', hsnCode: '33049990', gstRate: 18, mrp: 399.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '50ml Tube' },
  { name: 'Lakme 9to5 Primer + Matte Foundation Tube', genericName: 'Matte Complexion Foundation', brand: 'Lakme', manufacturer: 'Hindustan Unilever Ltd', composition: 'Built-in Primer + Matte Liquid Formula', category: 'Cosmetics & Beauty', salt: 'Face Foundation', hsnCode: '33049990', gstRate: 18, mrp: 525.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '30ml Tube' },
  { name: 'Ponds Super Light Gel Oil-Free Moisturizer 100g', genericName: 'Hyaluronic Acid + Vitamin E Gel', brand: 'Ponds', manufacturer: 'Hindustan Unilever Ltd', composition: 'Hyaluronic Acid + Vitamin E Gel', category: 'Cosmetics & Beauty', salt: 'Gel Moisturizer', hsnCode: '33049990', gstRate: 18, mrp: 299.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '100g Jar' },
  { name: 'Ponds Magic Freshness Talcum Powder 100g', genericName: 'Cooling Fragrance Talc', brand: 'Ponds', manufacturer: 'Hindustan Unilever Ltd', composition: 'Purified Talc + Acacia Fragrance', category: 'Cosmetics & Beauty', salt: 'Talcum Powder', hsnCode: '33049190', gstRate: 18, mrp: 115.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '100g Bottle' },
  { name: 'Lacto Calamine Daily Face Care Lotion Oily Skin 120ml', genericName: 'Kaolin Clay + Zinc Oxide + Glycerin Lotion', brand: 'Lacto Calamine', manufacturer: 'Piramal Consumer Products', composition: 'Kaolin Clay + Zinc Oxide + Glycerin', category: 'Cosmetics & Beauty', salt: 'Oil Balance Calamine', hsnCode: '33049990', gstRate: 18, mrp: 230.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '120ml Bottle' },
  { name: 'Himalaya Purifying Neem Face Wash 150ml', genericName: 'Neem & Turmeric Anti-Pimple Cleanser', brand: 'Himalaya', manufacturer: 'Himalaya Wellness Company', composition: 'Nimba (Neem) + Haridra (Turmeric)', category: 'Cosmetics & Beauty', salt: 'Neem Face Wash', hsnCode: '33049990', gstRate: 18, mrp: 215.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '150ml Tube' },
  { name: 'Cetaphil Gentle Skin Cleanser 125ml', genericName: 'Niacinamide + Panthenol + Glycerin Cleanser', brand: 'Cetaphil', manufacturer: 'Galderma India Pvt Ltd', composition: 'Soap-Free Dermatologist Recommended Formula', category: 'Dermatological / Skin Care', salt: 'Gentle Cleanser', hsnCode: '34013019', gstRate: 18, mrp: 399.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '125ml Bottle' },
  { name: 'Garnier Bright Complete Vitamin C Face Wash 100g', genericName: 'Yuzu Lemon + Vitamin C Foaming Cleanser', brand: 'Garnier', manufacturer: "L'Oreal India Pvt Ltd", composition: 'Ascorbic Acid + Yuzu Lemon Extract', category: 'Cosmetics & Beauty', salt: 'Vitamin C Face Wash', hsnCode: '33049990', gstRate: 18, mrp: 199.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '100g Tube' },
  { name: 'Vaseline Original Pure Skin Jelly 85g', genericName: 'Triple Purified White Petroleum Jelly IP', brand: 'Vaseline', manufacturer: 'Hindustan Unilever Ltd', composition: '100% Pure Petroleum Jelly', category: 'Cosmetics & Beauty', salt: 'Petroleum Jelly', hsnCode: '27121090', gstRate: 18, mrp: 110.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '85g Jar' },
  { name: 'Boroplus Antiseptic Moisturizing Cream 80ml', genericName: 'Ayurvedic Aloe Neem Antiseptic Cream', brand: 'Boroplus', manufacturer: 'Emami Ltd', composition: 'Neem + Aloe Vera + Tulsi + Chandan', category: 'Cosmetics & Beauty', salt: 'Antiseptic Cream', hsnCode: '33049990', gstRate: 18, mrp: 115.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '80ml Tube' },
  { name: 'Boroline Ultra Smooth Antiseptic Cream 40g', genericName: 'Boric Acid + Zinc Oxide + Lanolin Cream', brand: 'Boroline', manufacturer: 'G.D. Pharmaceuticals', composition: 'Boric Acid 1% + Zinc Oxide 3% + Lanolin', category: 'Cosmetics & Beauty', salt: 'Night Repair Cream', hsnCode: '33049990', gstRate: 18, mrp: 90.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '40g Tube' },
  { name: 'Vicco Turmeric Ayurvedic Skin Cream 50g', genericName: 'Turmeric + Sandalwood Oil Ayurvedic Cream', brand: 'Vicco', manufacturer: 'Vicco Laboratories', composition: 'Haridra + Chandan Oil Base', category: 'Cosmetics & Beauty', salt: 'Turmeric Skin Cream', hsnCode: '33049990', gstRate: 18, mrp: 175.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '50g Tube' },
  { name: 'Minimalist SPF 50 Multivitamin Sunscreen 50g', genericName: 'SPF 50 PA++++ Multi-UV Filters + Vitamins', brand: 'Minimalist', manufacturer: 'Uprising Science Pvt Ltd', composition: 'Uvinul A Plus + Tinosorb M + Vit A/B3/E', category: 'Cosmetics & Beauty', salt: 'Sunscreen Cream', hsnCode: '33049990', gstRate: 18, mrp: 399.0, prescriptionCategory: 'OTC', dosageForm: 'Cosmetic', productType: 'Cosmetic', unit: '50g Tube' },

  // Cold Drinks, Energy Drinks, Mineral Water & Hydration
  { name: 'Coca-Cola Original Taste 250ml Bottle', genericName: 'Carbonated Soft Drink Cold Beverage', brand: 'Coca-Cola', manufacturer: 'Hindustan Coca-Cola Beverages', composition: 'Carbonated Water + Sugar + Caramel Color', category: 'Cold Drinks & Beverages', salt: 'Cola Cold Drink', hsnCode: '22021010', gstRate: 28, mrp: 20.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '250ml Bottle' },
  { name: 'Coca-Cola Chilled 500ml PET Bottle', genericName: 'Carbonated Cola Beverage 500ml', brand: 'Coca-Cola', manufacturer: 'Hindustan Coca-Cola Beverages', composition: 'Carbonated Water + Cola Flavor', category: 'Cold Drinks & Beverages', salt: 'Cola Cold Drink', hsnCode: '22021010', gstRate: 28, mrp: 40.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '500ml Bottle' },
  { name: 'Thums Up Strong Taste 250ml Bottle', genericName: 'Strong Carbonated Cola Beverage', brand: 'Thums Up', manufacturer: 'Hindustan Coca-Cola Beverages', composition: 'Carbonated Water + Strong Masala Cola', category: 'Cold Drinks & Beverages', salt: 'Strong Cola Drink', hsnCode: '22021010', gstRate: 28, mrp: 20.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '250ml Bottle' },
  { name: 'Thums Up 750ml Party Bottle', genericName: 'Strong Carbonated Cola 750ml', brand: 'Thums Up', manufacturer: 'Hindustan Coca-Cola Beverages', composition: 'Carbonated Cola Beverage', category: 'Cold Drinks & Beverages', salt: 'Strong Cola Drink', hsnCode: '22021010', gstRate: 28, mrp: 45.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '750ml Bottle' },
  { name: 'Sprite Lemon-Lime Cold Drink 250ml', genericName: 'Clear Lemon-Lime Carbonated Drink', brand: 'Sprite', manufacturer: 'Hindustan Coca-Cola Beverages', composition: 'Carbonated Water + Lemon-Lime Flavor', category: 'Cold Drinks & Beverages', salt: 'Lemon Cold Drink', hsnCode: '22021010', gstRate: 28, mrp: 20.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '250ml Bottle' },
  { name: 'Sprite 500ml Chilled PET Bottle', genericName: 'Clear Lemon-Lime Cold Drink 500ml', brand: 'Sprite', manufacturer: 'Hindustan Coca-Cola Beverages', composition: 'Carbonated Lemon-Lime Beverage', category: 'Cold Drinks & Beverages', salt: 'Lemon Cold Drink', hsnCode: '22021010', gstRate: 28, mrp: 40.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '500ml Bottle' },
  { name: 'Limca Nimbu Fizz Cold Drink 250ml', genericName: 'Lemon Zesty Lime Soft Drink', brand: 'Limca', manufacturer: 'Hindustan Coca-Cola Beverages', composition: 'Carbonated Lime Drink', category: 'Cold Drinks & Beverages', salt: 'Lime Cold Drink', hsnCode: '22021010', gstRate: 28, mrp: 20.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '250ml Bottle' },
  { name: 'Fanta Orange Flavoured Cold Drink 250ml', genericName: 'Orange Sparkling Soft Drink', brand: 'Fanta', manufacturer: 'Hindustan Coca-Cola Beverages', composition: 'Carbonated Orange Beverage', category: 'Cold Drinks & Beverages', salt: 'Orange Cold Drink', hsnCode: '22021010', gstRate: 28, mrp: 20.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '250ml Bottle' },
  { name: 'Pepsi Cold Drink 250ml Bottle', genericName: 'Carbonated Cola Cold Drink', brand: 'Pepsi', manufacturer: 'Varun Beverages / PepsiCo India', composition: 'Carbonated Cola Beverage', category: 'Cold Drinks & Beverages', salt: 'Cola Cold Drink', hsnCode: '22021010', gstRate: 28, mrp: 20.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '250ml Bottle' },
  { name: 'Mountain Dew Citrus Cold Drink 250ml', genericName: 'Citrus Flavoured Soft Drink', brand: 'Mountain Dew', manufacturer: 'Varun Beverages / PepsiCo India', composition: 'Carbonated Citrus + Caffeine', category: 'Cold Drinks & Beverages', salt: 'Citrus Cold Drink', hsnCode: '22021010', gstRate: 28, mrp: 20.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '250ml Bottle' },
  { name: 'Sting Red Berry Energy Drink 250ml', genericName: 'Caffeinated Ginseng Berry Energy Drink', brand: 'Sting', manufacturer: 'Varun Beverages / PepsiCo India', composition: 'Caffeine + Taurine + Vitamin B + Ginseng', category: 'Cold Drinks & Beverages', salt: 'Energy Cold Drink', hsnCode: '22029990', gstRate: 28, mrp: 20.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '250ml Bottle' },
  { name: 'Red Bull Energy Drink 250ml Can', genericName: 'Taurine + Caffeine + B-Group Vitamins Energy Drink', brand: 'Red Bull', manufacturer: 'Red Bull India Pvt Ltd', composition: 'Taurine + Caffeine + Niacin + B6/B12', category: 'Cold Drinks & Beverages', salt: 'Energy Drink Can', hsnCode: '22029990', gstRate: 28, mrp: 125.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '250ml Can' },
  { name: 'Maaza Mango Juice Drink 250ml', genericName: 'Alphonso Mango Fruit Beverage', brand: 'Maaza', manufacturer: 'Hindustan Coca-Cola Beverages', composition: 'Mango Pulp + Sugar + Citric Acid', category: 'Cold Drinks & Beverages', salt: 'Mango Juice Drink', hsnCode: '22029920', gstRate: 12, mrp: 20.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '250ml Bottle' },
  { name: 'Frooti Mango Drink 200ml Tetra Pak', genericName: 'Fresh Mango Juice Tetra Beverage', brand: 'Frooti', manufacturer: 'Parle Agro Pvt Ltd', composition: 'Mango Pulp Concentrate + Water', category: 'Cold Drinks & Beverages', salt: 'Mango Tetra Drink', hsnCode: '22029920', gstRate: 12, mrp: 10.0, prescriptionCategory: 'OTC', dosageForm: 'Cold Drink', productType: 'Beverage', unit: '200ml Tetra' },
  { name: 'ORSL Apple Electrolyte Hydration Drink 200ml', genericName: 'Ready-to-Drink Electrolytes + Vitamin C', brand: 'ORSL', manufacturer: 'JNTL Consumer Health (Johnson & Johnson)', composition: 'Sodium + Potassium + Chloride + Vitamin C', category: 'Cold Drinks & Beverages', salt: 'Oral Electrolyte Drink', hsnCode: '22029990', gstRate: 12, mrp: 42.0, prescriptionCategory: 'OTC', dosageForm: 'Liquid / Tetra', productType: 'Beverage', unit: '200ml Tetra' },
  { name: 'ORSL Orange Electrolyte Drink 200ml', genericName: 'Ready-to-Drink Electrolytes + Energy', brand: 'ORSL', manufacturer: 'JNTL Consumer Health (Johnson & Johnson)', composition: 'Electrolytes + Vitamin C + Dextrose', category: 'Cold Drinks & Beverages', salt: 'Oral Electrolyte Drink', hsnCode: '22029990', gstRate: 12, mrp: 42.0, prescriptionCategory: 'OTC', dosageForm: 'Liquid / Tetra', productType: 'Beverage', unit: '200ml Tetra' },
  { name: 'Glucon-D Instant Energy Regular 200g', genericName: '99.4% Pure Glucose + Calcium + Vitamin D', brand: 'Glucon-D', manufacturer: 'Zydus Wellness Ltd', composition: 'Dextrose + Calcium Phosphate + Vitamin D', category: 'Health Drinks & Nutrition', salt: 'Glucose Powder', hsnCode: '17023039', gstRate: 18, mrp: 72.0, prescriptionCategory: 'OTC', dosageForm: 'Powder', productType: 'FMCG', unit: '200g Box' },
  { name: 'Electral WHO ORS Powder Sachet 21.8g', genericName: 'Oral Rehydration Salts IP WHO Formula', brand: 'Electral', manufacturer: 'FDC Limited', composition: 'Sodium Chloride + Potassium Chloride + Citrate + Dextrose', category: 'Gastrointestinal', salt: 'Oral Rehydration Salts', hsnCode: '30049099', gstRate: 12, mrp: 22.8, prescriptionCategory: 'OTC', dosageForm: 'Sachet', productType: 'Standard', unit: '21.8g Sachet' },
  { name: 'Bisleri Packaged Mineral Water 1 Litre', genericName: 'Ozonized Packaged Drinking Water with Minerals', brand: 'Bisleri', manufacturer: 'Bisleri International Pvt Ltd', composition: 'Purified Water + Added Minerals', category: 'Cold Drinks & Beverages', salt: 'Mineral Water 1L', hsnCode: '22011010', gstRate: 18, mrp: 20.0, prescriptionCategory: 'OTC', dosageForm: 'Water Bottle', productType: 'Beverage', unit: '1L Bottle' },
  { name: 'Bisleri Packaged Drinking Water 500ml', genericName: 'Packaged Drinking Water 500ml', brand: 'Bisleri', manufacturer: 'Bisleri International Pvt Ltd', composition: 'Purified Water + Added Minerals', category: 'Cold Drinks & Beverages', salt: 'Mineral Water 500ml', hsnCode: '22011010', gstRate: 18, mrp: 10.0, prescriptionCategory: 'OTC', dosageForm: 'Water Bottle', productType: 'Beverage', unit: '500ml Bottle' },

  // Balms, Hygiene, Shampoos, Soaps, Baby & Surgical Essentials
  { name: 'Zandu Balm Ultra Power 25ml', genericName: 'Ayurvedic Strong Headache & Body Pain Balm', brand: 'Zandu', manufacturer: 'Emami Ltd', composition: 'Menthol + Gaultheria Oil + Eucalyptus', category: 'Balm, Rubs & Pain Relief', salt: 'Pain Relief Balm', hsnCode: '30049011', gstRate: 12, mrp: 120.0, prescriptionCategory: 'OTC', dosageForm: 'Balm', productType: 'FMCG', unit: '25ml Bottle' },
  { name: 'Vicks VapoRub Cold & Cough Relief 50ml', genericName: 'Camphor + Menthol + Eucalyptus Topical Rub', brand: 'Vicks', manufacturer: 'Procter & Gamble Health', composition: 'Pudina 2.82% + Karpoor 5.25% + Nilgiri', category: 'Balm, Rubs & Pain Relief', salt: 'Vaporizing Rub', hsnCode: '30049011', gstRate: 12, mrp: 165.0, prescriptionCategory: 'OTC', dosageForm: 'Balm', productType: 'FMCG', unit: '50ml Jar' },
  { name: 'Moov Pain Relief Specialist Spray 80g', genericName: 'Wintergreen + Turpentine + Nilgiri Spray', brand: 'Moov', manufacturer: 'Reckitt Benckiser Healthcare', composition: 'Wintergreen Oil 15% + Menthol 5%', category: 'Balm, Rubs & Pain Relief', salt: 'Pain Spray', hsnCode: '30049011', gstRate: 12, mrp: 310.0, prescriptionCategory: 'OTC', dosageForm: 'Spray', productType: 'FMCG', unit: '80g Can' },
  { name: 'Volini Pain Relief Gel 75g', genericName: 'Diclofenac Diethylamine + Linseed Oil + Methyl Salicylate', brand: 'Volini', manufacturer: 'Sun Pharmaceutical Industries Ltd', composition: 'Diclofenac 1.16% + Methyl Salicylate 10% + Menthol 5%', category: 'Balm, Rubs & Pain Relief', salt: 'Diclofenac Pain Gel', hsnCode: '30049099', gstRate: 12, mrp: 265.0, prescriptionCategory: 'OTC', dosageForm: 'Gel', productType: 'Standard', unit: '75g Tube' },
  { name: 'Whisper Ultra Clean XL+ Wings Sanitary Pads 15s', genericName: 'Odour Lock Extra Long Sanitary Napkins', brand: 'Whisper', manufacturer: 'Procter & Gamble Hygiene', composition: 'Ultra Absorbent Gel Core XL+', category: 'Sanitary Pads & Hygiene', salt: 'Sanitary Pads', hsnCode: '96190010', gstRate: 0, mrp: 215.0, prescriptionCategory: 'OTC', dosageForm: 'Hygiene Pack', productType: 'FMCG', unit: 'Pack of 15' },
  { name: 'Stayfree Secure Cottony XL Sanitary Pads 18s', genericName: 'All-Day Odour Control Cottony Pads', brand: 'Stayfree', manufacturer: 'JNTL Consumer Health', composition: 'Cottony Soft Extra Long Wings', category: 'Sanitary Pads & Hygiene', salt: 'Sanitary Pads', hsnCode: '96190010', gstRate: 0, mrp: 199.0, prescriptionCategory: 'OTC', dosageForm: 'Hygiene Pack', productType: 'FMCG', unit: 'Pack of 18' },
  { name: 'Clinic Plus Strong & Long Health Shampoo 340ml', genericName: 'Milk Protein & Multivitamin Hair Shampoo', brand: 'Clinic Plus', manufacturer: 'Hindustan Unilever Ltd', composition: 'Milk Protein Formula', category: 'Shampoo & Hair Care', salt: 'Hair Shampoo', hsnCode: '33051090', gstRate: 18, mrp: 245.0, prescriptionCategory: 'OTC', dosageForm: 'Shampoo', productType: 'Cosmetic', unit: '340ml Bottle' },
  { name: 'Head & Shoulders Cool Menthol Shampoo 340ml', genericName: 'Anti-Dandruff Zinc Pyrithione Shampoo', brand: 'Head & Shoulders', manufacturer: 'Procter & Gamble', composition: 'ZPT + Cooling Menthol', category: 'Shampoo & Hair Care', salt: 'Anti-Dandruff Shampoo', hsnCode: '33051090', gstRate: 18, mrp: 390.0, prescriptionCategory: 'OTC', dosageForm: 'Shampoo', productType: 'Cosmetic', unit: '340ml Bottle' },
  { name: 'Dettol Antiseptic Liquid Disinfectant 500ml', genericName: 'Chloroxylenol B.P. 4.8% w/v Antiseptic', brand: 'Dettol', manufacturer: 'Reckitt Benckiser Healthcare', composition: 'Chloroxylenol 4.8% + Pine Oil', category: 'Soaps, Body Wash & Sanitizers', salt: 'Antiseptic Liquid', hsnCode: '38089400', gstRate: 18, mrp: 218.0, prescriptionCategory: 'OTC', dosageForm: 'Liquid', productType: 'Surgical', unit: '500ml Bottle' },
  { name: 'Betadine 10% Povidone-Iodine Antiseptic Solution 100ml', genericName: 'Povidone-Iodine IP 10% Microbicidal Solution', brand: 'Betadine', manufacturer: 'Win-Medicare Pvt Ltd', composition: 'Povidone-Iodine 10% w/v', category: 'Surgical & First Aid', salt: 'Povidone-Iodine', hsnCode: '30049099', gstRate: 12, mrp: 132.0, prescriptionCategory: 'OTC', dosageForm: 'Solution', productType: 'Surgical', unit: '100ml Bottle' },
  { name: 'Pampers Active Baby Pants Large (L) 28s', genericName: 'Soft Cotton Breathable Baby Pant Diapers', brand: 'Pampers', manufacturer: 'Procter & Gamble', composition: 'Aloe Vera Lotion + Magic Gel Channels', category: 'Baby Care & Diapers', salt: 'Baby Diapers L', hsnCode: '96190090', gstRate: 12, mrp: 549.0, prescriptionCategory: 'OTC', dosageForm: 'Diaper Pack', productType: 'FMCG', unit: 'Pack of 28' },
  { name: 'Colgate Strong Teeth Anticavity Toothpaste 200g', genericName: 'Calcium Boost + Fluoride Toothpaste', brand: 'Colgate', manufacturer: 'Colgate-Palmolive India', composition: 'Sodium Monofluorophosphate + Amino Shakti', category: 'Oral & Dental Care', salt: 'Dental Toothpaste', hsnCode: '33061020', gstRate: 18, mrp: 135.0, prescriptionCategory: 'OTC', dosageForm: 'Paste', productType: 'FMCG', unit: '200g Tube' },
  { name: 'Sensodyne Fresh Mint Toothpaste 150g', genericName: 'Potassium Nitrate Sensitive Teeth Paste', brand: 'Sensodyne', manufacturer: 'Haleon / GSK Consumer', composition: 'Potassium Nitrate 5% + Sodium Fluoride', category: 'Oral & Dental Care', salt: 'Sensitivity Paste', hsnCode: '33061020', gstRate: 18, mrp: 215.0, prescriptionCategory: 'OTC', dosageForm: 'Paste', productType: 'FMCG', unit: '150g Tube' },
  { name: 'Accu-Chek Active Blood Glucose Test Strips 50s', genericName: 'In-Vitro Blood Glucose Test Strips', brand: 'Accu-Chek', manufacturer: 'Roche Diabetes Care India', composition: '50 Diagnostic Test Strips + Code Chip', category: 'Surgical & First Aid', salt: 'Glucometer Strips', hsnCode: '38220090', gstRate: 12, mrp: 999.0, prescriptionCategory: 'OTC', dosageForm: 'Diagnostic Kit', productType: 'Surgical', unit: 'Box of 50 Strips' }
];

const COSMETIC_VARIANTS = [
  { brand: 'Lakme', company: 'Hindustan Unilever Ltd', items: ['Sun Expert SPF 50 Gel', 'Sun Expert SPF 30 Lotion', 'Absolute Blur Perfect Primer', 'Peach Milk Moisturizer', '9to5 CC Cream Beige', '9to5 CC Cream Honey', 'Lumi Lit Cream', 'Vitamin C+ Serum', 'Rose Face Powder', 'Kajal Eyeconic Black', 'Lip Love Lip Balm Strawberry', 'Clean Up Face Wash', 'Complexion Care Compact', 'Youth Infinity Night Cream'] },
  { brand: 'Nivea', company: 'Beiersdorf / Nivea India', items: ['Soft Light Cream', 'Creme Classic Tin', 'Body Milk Dry Skin', 'Aloe Hydration Lotion', 'Express Hydration Lotion', 'Whitening Cell Repair Lotion', 'Pearl & Beauty Roll-On', 'Fresh Active Deodorant', 'Men Dark Spot Reduction Face Wash', 'Milk Delights Honey Face Wash', 'Lip Care Original', 'Lip Care Cherry', 'Sun Protect Moisture SPF 50'] },
  { brand: 'Ponds', company: 'Hindustan Unilever Ltd', items: ['Super Light Gel Moisturizer', 'Bright Beauty Spotless Cream', 'Age Miracle Wrinkle Corrector', 'Pure Detox Charcoal Face Wash', 'Bright Beauty Face Wash', 'Dreamflower Pink Lily Talc', 'Sandal Radiance Talc', 'Cold Cream Honey', 'BB+ Fairness Cream Ivory', 'Light Moisturizer Non-Oily', 'Pimple Clear Face Wash'] },
  { brand: 'Garnier', company: "L'Oreal India Pvt Ltd", items: ['Bright Complete Vitamin C Serum', 'Bright Complete Cream SPF 40', 'Micellar Cleansing Water Pink', 'Micellar Oil-Infused Water', 'AcnoFight Anti-Pimple Face Wash', 'Men PowerWhite Face Wash', 'Color Naturals Natural Black 1', 'Color Naturals Darkest Brown 3', 'Fructis Long & Strong Shampoo', 'Serum Mask Hydra Bomb Green Tea'] },
  { brand: 'Himalaya', company: 'Himalaya Wellness Company', items: ['Purifying Neem Face Wash', 'Purifying Neem Peel-Off Mask', 'Tan Removal Orange Face Wash', 'Gentle Exfoliating Apricot Scrub', 'Nourishing Skin Cream', 'Lip Balm Strawberry', 'Rich Cocoa Butter Lip Balm', 'Under Eye Cream', 'Clear Complexion Whitening Cream', 'FootCare Cream Crack Heal', 'Anti-Dandruff Tea Tree Shampoo', 'Protein Gentle Hair Shampoo'] },
  { brand: 'Cetaphil', company: 'Galderma India Pvt Ltd', items: ['Gentle Skin Cleanser', 'Oily Skin Cleanser', 'Moisturising Cream Jar', 'Moisturising Lotion Dry Skin', 'DAM Daily Advance Ultra Hydrating', 'Bright Healthy Radiance Cleanser', 'Sun SPF 50+ Light Gel', 'Baby Gentle Wash & Shampoo', 'Baby Daily Lotion Shea Butter'] },
  { brand: 'Mamaearth', company: 'Honasa Consumer Ltd', items: ['Ubtan Face Wash', 'Vitamin C Foaming Face Wash', 'Onion Hair Oil', 'Onion Anti-Hairfall Shampoo', 'Tea Tree Face Serum', 'Aqua Glow Gel Face Moisturizer', 'Rice Water Dewy Toner', 'Ultra Light Indian Sunscreen SPF 50', 'Bye Bye Blemishes Cream', 'Aloe Vera Pure Gel'] },
  { brand: 'Lotus Herbals', company: 'Lotus Herbals Pvt Ltd', items: ['Safe Sun UV Screen Matte Gel SPF 50', 'Safe Sun 3-in-1 Matte Look SPF 40', 'WhiteGlow Skin Whitening Gel Creme', 'Radiant Gold Facial Kit', 'Jojobawash Active Milli Capsules', 'YouthRx Anti-Ageing Day Cream', 'Tea Tree Anti-Acne Gel'] },
  { brand: 'Minimalist', company: 'Uprising Science Pvt Ltd', items: ['10% Niacinamide Face Serum', '2% Salicylic Acid Serum', '10% Vitamin C Face Serum', '2% Hyaluronic Acid Serum', 'SPF 50 Multi-Vitamin Sunscreen', 'Alpha Arbutin 2% Serum', 'Marula Oil 5% Moisturizer', 'Glycolic Acid 8% Exfoliant'] },
  { brand: 'Neutrogena', company: 'JNTL Consumer Health', items: ['Ultra Sheer Dry-Touch Sunblock SPF 50+', 'Hydro Boost Water Gel', 'Oil-Free Acne Face Wash', 'Deep Clean Foaming Cleanser', 'Norwegian Formula Hand Cream'] },
  { brand: 'Vaseline', company: 'Hindustan Unilever Ltd', items: ['Original Pure Skin Jelly', 'Healthy Bright Daily Lotions', 'Intensive Care Deep Restore', 'Cocoa Glow Moisturizing Body Lotion', 'Aloe Fresh Hydrating Gel', 'Lip Therapy Rosy Lips Tin'] },
  { brand: "L'Oreal Paris", company: "L'Oreal India Pvt Ltd", items: ['Glycolic Bright Serum', 'Hyaluron Moisture 72H Shampoo', 'Total Repair 5 Conditioner', 'Extraordinary Oil Hair Serum', 'Revitalift Crystal Micro-Essence', 'UV Defender Matte & Fresh SPF 50'] },
  { brand: 'Dove', company: 'Hindustan Unilever Ltd', items: ['Cream Beauty Bathing Bar', 'Intense Repair Shampoo', 'Hair Fall Rescue Shampoo', 'Deep Moisture Body Wash', 'Indulgent Nourishment Body Lotion', 'Gentle Exfoliating Body Polish'] },
  { brand: 'Biotique', company: 'Bio Veda Action Research', items: ['Bio Honey Gel Face Wash', 'Bio Papaya Visibly Ageless Scrub', 'Bio Cucumber Pore Tightening Toner', 'Bio Coconut Whitening Cream', 'Bio Green Apple Fresh Shampoo', 'Bio Bhringraj Therapeutic Oil'] }
];

const COLD_DRINK_AND_FMCG_LINES = [
  // Cold Drinks & Beverages
  { brand: 'Coca-Cola', company: 'Hindustan Coca-Cola Beverages', cat: 'Cold Drinks & Beverages', hsn: '22021010', gst: 28, form: 'Cold Drink', names: ['Coca-Cola Classic', 'Coca-Cola Zero Sugar', 'Coca-Cola Diet Coke', 'Thums Up Strong', 'Thums Up Charged', 'Sprite Lemon-Lime', 'Sprite Zero Sugar', 'Fanta Orange', 'Fanta Apple Delite', 'Limca Lemon Zest', 'RimZim Masala Soda', 'Kinley Club Soda'], sizes: ['200ml Glass', '250ml Bottle', '300ml Can', '500ml PET', '750ml PET', '1.25L Bottle', '2L Family Pack'], mrps: [15, 20, 40, 40, 45, 70, 95] },
  { brand: 'PepsiCo / Varun', company: 'Varun Beverages / PepsiCo India', cat: 'Cold Drinks & Beverages', hsn: '22021010', gst: 28, form: 'Cold Drink', names: ['Pepsi Classic Cola', 'Pepsi Black Zero Sugar', 'Mountain Dew Neon', '7Up Clear Lemon', 'Mirinda Orange', 'Sting Energy Red', 'Sting Energy Blue', 'Duke Lemonade', 'Evervess Club Soda', 'Gatorade Blue Bolt', 'Gatorade Orange', 'Tropicana Mixed Fruit', 'Tropicana Guava Delight', 'Slice Thick Mango'], sizes: ['200ml Tetra', '250ml PET', '300ml Can', '500ml PET', '750ml PET', '1L Bottle'], mrps: [20, 20, 35, 40, 45, 65] },
  { brand: 'Energy & Hydration', company: 'Red Bull / Monster / JNTL', cat: 'Cold Drinks & Beverages', hsn: '22029990', gst: 28, form: 'Cold Drink', names: ['Red Bull Energy Drink', 'Red Bull Sugarfree', 'Red Bull Tropical Yellow', 'Monster Energy Green', 'Monster Ultra Zero White', 'Red Bull Red Edition Watermelon', 'ORSL Apple Hydration', 'ORSL Orange Hydration', 'ORSL Lemon Hydration', 'Electrorush Berry Tetra', 'Ocean Fruit Water Peach'], sizes: ['200ml Tetra', '250ml Can', '350ml Can', '500ml PET'], mrps: [42, 125, 125, 60] },
  { brand: 'Fruit Juices & Water', company: 'Dabur / ITC / Parle / Bisleri', cat: 'Cold Drinks & Beverages', hsn: '22029920', gst: 12, form: 'Beverage', names: ['Maaza Mango', 'Frooti Mango', 'Appy Fizz Apple', 'Real Fruit Power Mixed Fruit', 'Real Fruit Power Pomegranate', 'Real Fruit Power Cranberry', 'Real Active Coconut Water', 'B Natural Guava', 'Paper Boat Aamras', 'Paper Boat Jaljeera', 'Bisleri Mineral Water', 'Bisleri Vedica Mountain Water', 'Kinley Drinking Water', 'Amul Kool Elaichi', 'Amul Kool Kesar', 'Amul Buttermilk Masti'], sizes: ['180ml Bottle', '200ml Tetra', '250ml PET', '500ml Bottle', '1L Pack'], mrps: [25, 20, 25, 30, 120] },

  // Balms, Pain Sprays & Rubs
  { brand: 'Pain & Balm Care', company: 'Emami / Reckitt / Sun / P&G', cat: 'Balm, Rubs & Pain Relief', hsn: '30049011', gst: 12, form: 'Balm / Spray', names: ['Zandu Balm Green Classic', 'Zandu Balm Ultra Power', 'Zandu Ortho Vedic Oil', 'Amrutanjan Yellow Balm', 'Amrutanjan Strong Extra Power', 'Amrutanjan Roll-On Headache', 'Vicks VapoRub', 'Vicks Inhaler Nasal Stick', 'Moov Strong Pain Cream', 'Moov Advance Diclofenac Gel', 'Moov Pain Spray', 'Volini Maxx Pain Gel', 'Volini Knee & Joint Spray', 'Iodex Rapid Action Spray', 'Iodex Pain Balm', 'Omnigel Diclofenac Pain Gel', 'Tiger Balm Red Extra Strength', 'Tiger Balm White Mild'], sizes: ['10g', '25g', '50g', '75g', '100ml'], mrps: [45, 95, 165, 225, 295] },

  // Sanitary Pads, Diapers & Baby Care
  { brand: 'Hygiene & Baby Care', company: 'P&G / JNTL / Unicharm / Nestle', cat: 'Sanitary Pads & Hygiene', hsn: '96190010', gst: 0, form: 'Hygiene Pack', names: ['Whisper Ultra Clean XL', 'Whisper Ultra Soft XL+', 'Whisper Choice Ultra Regular', 'Whisper Maxi Nights XXXL', 'Stayfree Secure XL Wings', 'Stayfree Dry-Max All Night', 'Sofy Bodyfit AntiBacteria XL', 'Sofy Cool Mint XL', 'Pampers Active Baby Pants', 'Pampers All Round Protection', 'MamyPoko Pants Extra Absorb', 'Huggies Wonder Pants', 'Johnsons Baby Powder', 'Johnsons Baby Oil', 'Johnsons Top-To-Toe Wash', 'Johnsons Baby Lotion', 'Nestle Cerelac Wheat Apple', 'Nestle Nan Pro Stage 1', 'Similac Advance Infant Formula', 'PediaSure Vanilla Delight'], sizes: ['Pack of 7', 'Pack of 15', 'Pack of 30', '200g', '400g'], mrps: [95, 210, 395, 285, 650] },

  // Soaps, Shampoos & Oral Hygiene
  { brand: 'Hair, Bath & Oral', company: 'HUL / Reckitt / Colgate / ITC', cat: 'Soaps, Body Wash & Sanitizers', hsn: '34011190', gst: 18, form: 'Personal Care', names: ['Dettol Original Germ Soap', 'Dettol Cool Menthol Soap', 'Dettol Handwash Pump', 'Dettol Hand Sanitizer Gel', 'Savlon Moisture Shield Handwash', 'Lifebuoy Total 10 Soap', 'Medimix 18 Herbs Ayurvedic Soap', 'Pears Pure & Gentle Bar', 'Clinic Plus Egg Protein Shampoo', 'Sunsilk Black Shine Shampoo', 'Indulekha Bringha Hair Oil', 'Kesh King Ayurvedic Scalp Oil', 'Parachute Pure Coconut Oil', 'Colgate MaxFresh Red Gel', 'Colgate Visible White', 'Dabur Red Ayurvedic Paste', 'Sensodyne Rapid Relief', 'Listerine Cool Mint Mouthwash'], sizes: ['75g', '125g', '180ml', '340ml', '500ml'], mrps: [38, 65, 165, 285, 340] },

  // Surgical, Diagnostics & Eye Drops
  { brand: 'Surgical & First Aid', company: '3M / Roche / Morepen / Cipla / Allergan', cat: 'Surgical & First Aid', hsn: '30059090', gst: 12, form: 'Surgical', names: ['Hansaplast Washproof Bandages', 'Micropore Surgical Paper Tape 1 inch', 'Sterile Absorbent Cotton Roll', 'Crepe Elastic Bandage 10cm', 'Sterile Gauze Swabs 10x10cm', '3-Ply Meltblown Surgical Face Mask', 'N95 Particulate Respirator Mask', 'Nitrile Examination Gloves Medium', 'Disposable Insulin Syringe U-40', 'IV Cannula 20G Pink', 'Dr. Morepen GlucoOne Test Strips', 'Accu-Chek Instant Strips', 'Digital Clinical Thermometer', 'Pulse Oximeter Fingertip OLED', 'Nebulizer Adult Mask Kit', 'Prega News Pregnancy Test Card', 'Refresh Tears Eye Drops', 'Moxifloxacin 0.5% Eye Drops', 'Otrivin Oxy Fast Relief Nasal Spray', 'Cipladine Povidone Ointment'], sizes: ['Standard Pack', 'Box of 10', 'Box of 50', '10ml Dropper', '100g Roll'], mrps: [45, 140, 550, 95, 110] }
];

let cachedDefaultCatalog: DefaultCatalogItem[] | null = null;

export function getDefaultMedicalCatalog(): DefaultCatalogItem[] {
  if (cachedDefaultCatalog) {
    return cachedDefaultCatalog;
  }

  const catalog: DefaultCatalogItem[] = [];
  const seenNames = new Set<string>();
  let serial = 1;

  const pushUnique = (item: Omit<DefaultCatalogItem, 'id' | 'barcode' | 'rackNumber' | 'isDefault'> & {
    explicitId?: string;
    explicitBarcode?: string;
    explicitRack?: string;
  }) => {
    const cleanName = item.name.trim().slice(0, 195);
    const key = cleanName.toLowerCase();
    if (!cleanName || seenNames.has(key)) return;
    seenNames.add(key);

    const idx = serial++;
    const rackBand = String.fromCharCode(65 + (idx % 8)); // A..H
    const rackRow = ((idx % 12) + 1).toString().padStart(2, '0');
    const mrp = Math.max(1, Math.round(item.standardMrp * 100) / 100);
    const purchasePrice = Math.max(0.5, Math.round(item.purchasePrice * 100) / 100);
    const sellingPrice = Math.max(1, Math.round(item.sellingPrice * 100) / 100);

    catalog.push({
      id: item.explicitId || `MM-${String(idx).padStart(5, '0')}`,
      name: cleanName,
      genericName: (item.genericName || cleanName).trim().slice(0, 195),
      brand: (item.brand || cleanName.split(' ')[0]).trim().slice(0, 95),
      manufacturer: (item.manufacturer || 'Approved Indian Pharma Mfr').trim().slice(0, 145),
      composition: (item.composition || item.genericName || cleanName).trim().slice(0, 250),
      category: (item.category || 'General Medicine').trim().slice(0, 95),
      salt: (item.salt || item.genericName || cleanName).trim().slice(0, 145),
      hsnCode: (item.hsnCode || '30049099').trim().slice(0, 18),
      gstRate: Number.isFinite(Number(item.gstRate)) ? Number(item.gstRate) : 12,
      standardMrp: mrp,
      purchasePrice,
      sellingPrice,
      barcode: item.explicitBarcode || buildValidEan13(idx),
      rackNumber: item.explicitRack || `${rackBand}${((idx >> 3) % 4) + 1}-${rackRow}`,
      prescriptionCategory: item.prescriptionCategory || 'OTC',
      dosageForm: item.dosageForm || 'Tablet',
      productType: item.productType,
      standardPackaging: (item.standardPackaging || 'Strip of 10').trim().slice(0, 45),
      therapeuticClass: (item.therapeuticClass || item.category || 'General Care').trim().slice(0, 120),
      isDefault: true
    });
  };

  // 1. Preserve all existing curated legacy master medicines first
  for (const legacy of loadLegacySeedMasterList()) {
    const mrp = Number(legacy.standardMrp || legacy.mrp) || 100;
    pushUnique({
      explicitId: legacy.id,
      explicitBarcode: legacy.barcode,
      name: String(legacy.name || ''),
      genericName: String(legacy.genericName || legacy.name || ''),
      brand: String(legacy.brand || String(legacy.name || '').split(' ')[0]),
      manufacturer: String(legacy.manufacturer || 'Approved Indian Pharma'),
      composition: String(legacy.composition || legacy.genericName || ''),
      category: String(legacy.category || 'Antibiotics'),
      salt: String(legacy.salt || legacy.genericName || ''),
      hsnCode: String(legacy.hsnCode || '30049099'),
      gstRate: Number(legacy.gstRate ?? 12),
      standardMrp: mrp,
      purchasePrice: Math.round(mrp * 0.74 * 100) / 100,
      sellingPrice: Math.round(mrp * 0.92 * 100) / 100,
      prescriptionCategory: (legacy.prescriptionCategory as any) || 'OTC',
      dosageForm: String(legacy.dosageForm || 'Tablet'),
      productType: String(legacy.dosageForm || '').toLowerCase().includes('syrup') ? 'Syrup' : 'Standard',
      standardPackaging: String(legacy.standardPackaging || 'Strip of 10'),
      therapeuticClass: String(legacy.therapeuticClass || legacy.category || 'General')
    });
  }

  // 2. Curated Flagships + Pune/Maharashtra Regular Counter Tab-10 & Fast-Moving Medicines
  for (const item of [...CURATED_MEDICAL_AND_FMCG, ...PUNE_REGULAR_MEDICAL_ITEMS]) {
    const pRate = item.productType === 'Beverage' || item.productType === 'FMCG' ? 0.82 : 0.74;
    const sRate = item.productType === 'Beverage' ? 1.0 : 0.92;
    pushUnique({
      name: item.name,
      genericName: item.genericName,
      brand: item.brand,
      manufacturer: item.manufacturer,
      composition: item.composition,
      category: item.category,
      salt: item.salt,
      hsnCode: item.hsnCode,
      gstRate: item.gstRate,
      standardMrp: item.mrp,
      purchasePrice: item.mrp * pRate,
      sellingPrice: item.mrp * sRate,
      prescriptionCategory: item.prescriptionCategory,
      dosageForm: item.dosageForm,
      productType: item.productType,
      standardPackaging: item.unit,
      therapeuticClass: item.category
    });
  }

  // 3. Curated Cosmetics Line Extensions (~220 SKUs)
  for (const cos of COSMETIC_VARIANTS) {
    cos.items.forEach((productName, pIdx) => {
      const packSizes = pIdx % 3 === 0 ? ['50ml', '100ml'] : ['100g'];
      packSizes.forEach((sz, sIdx) => {
        const mrp = 125 + ((pIdx * 27 + sIdx * 75) % 450);
        pushUnique({
          name: `${cos.brand} ${productName} ${sz}`,
          genericName: `${cos.brand} Cosmetic Personal Care Formula`,
          brand: cos.brand,
          manufacturer: cos.company,
          composition: `${productName} Dermatologically Tested (${sz})`,
          category: 'Cosmetics & Beauty',
          salt: productName,
          hsnCode: '33049990',
          gstRate: 18,
          standardMrp: mrp,
          purchasePrice: mrp * 0.76,
          sellingPrice: mrp * 0.95,
          prescriptionCategory: 'OTC',
          dosageForm: 'Cosmetic',
          productType: 'Cosmetic',
          standardPackaging: `${sz} Pack`,
          therapeuticClass: 'Cosmetics & Skin Care'
        });
      });
    });
  }

  // 3b. All Shampoo, Hair Care, Face Wash & Cosmetic Brands across Small-to-Big Pack Sizes
  const appendCosmeticPackMatrix = (groups: CosmeticPackMatrixGroup[]) => {
    for (const grp of groups) {
      grp.variants.forEach((variantName, vIdx) => {
        grp.packs.forEach((packSpec) => {
          const rawMrp = Math.round(grp.baseMrp100 * packSpec.mrpMultiplier + (vIdx % 4) * 5);
          const boundedMrp =
            packSpec.minMrp !== undefined && packSpec.maxMrp !== undefined
              ? Math.min(packSpec.maxMrp, Math.max(packSpec.minMrp, rawMrp))
              : packSpec.minMrp !== undefined
              ? Math.max(packSpec.minMrp, rawMrp)
              : rawMrp;
          const displayName = variantName.toLowerCase().includes(grp.brand.toLowerCase().split(' ')[0])
            ? `${variantName} (${packSpec.label})`
            : `${grp.brand} ${variantName} (${packSpec.label})`;

          pushUnique({
            name: displayName,
            genericName: `${grp.brand} ${variantName} — ${packSpec.label}`,
            brand: grp.brand,
            manufacturer: grp.manufacturer,
            composition: `${variantName} — Pack Size ${packSpec.label}`,
            category: grp.category,
            salt: variantName,
            hsnCode: grp.hsnCode,
            gstRate: grp.gstRate,
            standardMrp: boundedMrp,
            purchasePrice: boundedMrp * 0.78,
            sellingPrice: boundedMrp * (boundedMrp <= 10 ? 1.0 : 0.95),
            prescriptionCategory: 'OTC',
            dosageForm: grp.dosageForm,
            productType: grp.productType,
            standardPackaging: packSpec.label,
            therapeuticClass: `${grp.category} • ${packSpec.label}`
          });
        });
      });
    }
  };

  appendCosmeticPackMatrix(SHAMPOO_AND_HAIR_CARE_GROUPS);
  appendCosmeticPackMatrix(FACE_WASH_AND_SKIN_COSMETIC_GROUPS);

  // 4. Cold Drinks, Balms, Hygiene, Baby Care, Oral & Surgical Extensions (~850 SKUs)
  for (const group of COLD_DRINK_AND_FMCG_LINES) {
    group.names.forEach((prodName, nIdx) => {
      group.sizes.forEach((sz, sIdx) => {
        const baseMrp = group.mrps[sIdx % group.mrps.length] + (nIdx % 3) * 5;
        const pType: DefaultCatalogItem['productType'] =
          group.cat === 'Cold Drinks & Beverages'
            ? 'Beverage'
            : group.cat === 'Surgical & First Aid'
            ? 'Surgical'
            : 'FMCG';
        pushUnique({
          name: `${prodName} (${sz})`,
          genericName: `${prodName} — ${group.cat}`,
          brand: group.brand,
          manufacturer: group.company,
          composition: `${prodName} Standard ${sz}`,
          category: group.cat,
          salt: prodName,
          hsnCode: group.hsn,
          gstRate: group.gst,
          standardMrp: baseMrp,
          purchasePrice: baseMrp * (pType === 'Beverage' ? 0.84 : 0.78),
          sellingPrice: baseMrp * (pType === 'Beverage' ? 1.0 : 0.95),
          prescriptionCategory: 'OTC',
          dosageForm: group.form,
          productType: pType,
          standardPackaging: sz,
          therapeuticClass: group.cat
        });
      });
    });
  }

  // 5. Syrups & Oral Liquids Matrix across 25 Indian Pharma Manufacturers (~850+ SKUs)
  const syrupCompanies = STANDARD_COMPANIES.slice(0, 26);
  SYRUP_FORMULATIONS.forEach((sSpec, sIdx) => {
    syrupCompanies.forEach((comp, cIdx) => {
      const priceFactor = 0.92 + (((sIdx + cIdx) % 7) * 0.03);
      const mrp = Math.round(sSpec.mrp * priceFactor);
      pushUnique({
        name: `${sSpec.stem} (${comp.tag})`,
        genericName: `${sSpec.salt} Oral Liquid IP`,
        brand: comp.tag,
        manufacturer: comp.name,
        composition: sSpec.salt,
        category: sSpec.category,
        salt: sSpec.salt,
        hsnCode: sSpec.hsnCode,
        gstRate: sSpec.gstRate,
        standardMrp: mrp,
        purchasePrice: mrp * 0.72,
        sellingPrice: mrp * 0.9,
        prescriptionCategory: sSpec.schedule,
        dosageForm: 'Syrup',
        productType: 'Syrup',
        standardPackaging: sSpec.pack,
        therapeuticClass: `${sSpec.category} Syrup`
      });
    });
  });

  // 6. Standard Branded Tablets & Capsules across ALL Major Pharma Companies (~4,800+ SKUs)
  ALL_TABLET_MOLECULES.forEach((mol, mIdx) => {
    STANDARD_COMPANIES.forEach((comp, cIdx) => {
      const variance = 0.9 + (((mIdx * 3 + cIdx) % 9) * 0.03);
      const mrp = Math.round(mol.baseMrp * variance);
      pushUnique({
        name: `${mol.stem} ${mol.form} - ${comp.tag}`,
        genericName: `${mol.composition} (${mol.form})`,
        brand: comp.tag,
        manufacturer: comp.name,
        composition: mol.composition,
        category: mol.category,
        salt: mol.salt,
        hsnCode: mol.hsnCode,
        gstRate: mol.gstRate,
        standardMrp: mrp,
        purchasePrice: mrp * 0.74,
        sellingPrice: mrp * 0.91,
        prescriptionCategory: mol.schedule,
        dosageForm: mol.form,
        productType: 'Standard',
        standardPackaging: mol.pack === 'Strip of 10' ? '10 Tab Strip' : mol.pack,
        therapeuticClass: mol.therapeuticClass
      });
    });
  });

  // 7. Generic Medicines & Generic Tablets across ALL Generic Divisions (~4,000+ SKUs)
  ALL_TABLET_MOLECULES.forEach((mol, mIdx) => {
    GENERIC_DIVISIONS.forEach((gen, gIdx) => {
      // Generics naturally cost ~35-55% less MRP with strong margin clarity
      const genericFactor = 0.45 + (((mIdx + gIdx) % 5) * 0.05);
      const mrp = Math.max(8, Math.round(mol.baseMrp * genericFactor));
      pushUnique({
        name: `${mol.stem} Generic ${mol.form} (${gen.tag})`,
        genericName: `${mol.composition} Generic IP`,
        brand: gen.tag,
        manufacturer: gen.name,
        composition: mol.composition,
        category: mol.category,
        salt: `${mol.salt} (Generic)`,
        hsnCode: mol.hsnCode,
        gstRate: mol.gstRate,
        standardMrp: mrp,
        purchasePrice: mrp * 0.55,
        sellingPrice: mrp * 0.85,
        prescriptionCategory: mol.schedule,
        dosageForm: `Generic ${mol.form}`,
        productType: 'Generic',
        standardPackaging: mol.pack === 'Strip of 10' ? '10 Tab Strip' : mol.pack,
        therapeuticClass: `Generic • ${mol.therapeuticClass}`
      });
    });
  });

  cachedDefaultCatalog = catalog;
  return catalog;
}
