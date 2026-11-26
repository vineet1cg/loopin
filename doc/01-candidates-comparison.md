# India-Specific Startup Candidates (React Native, YC-Caliber)

Four concrete candidates built around India-specific regulatory, operational, and mobile-first realities. Generic low-ARPU SMB utilities (basic khata, basic attendance, generic POS) are intentionally excluded because incumbents (Khatabook, Vyapar, PagarBook) already own them with thin unit economics.

---

## Summary Comparison

| Candidate | Core Customer | Primary Pain | Mobile-First Wedge | Main Risk | Large-Business Ceiling |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. MSME Job-Work "Gate-to-Tally" & ITC-04 Network** *(Recommended)* | ₹10–250 Cr Indian manufacturers + their 10–60 external job-workers | Unreconciled Rule-55 challans, 3–8% material/scrap leakage, GST ITC-04 "deemed supply" penalties | Gate OCR + weigh/count + photo/vernacular voice + job-worker OTP confirm | Job-worker resistance to scrap transparency; Tally inertia | **High ($1B+ path):** Viral factory-to-job-worker network → embedded TReDS/credit + machine capacity marketplace |
| **2. PM Surya Ghar & C&I Solar Field-to-Subsidy OS** | Tier-2/3 rooftop solar EPCs (10–200 installs/mo) | DCR/ALMM serial mistakes voiding ₹78k subsidies; blurry rooftop photos & DISCOM rejections freezing 20–40% cash | Offline rooftop barcode/OCR serial lock + guided photo QC + pre-submission checks | Crowded Indian solar CRMs (Solar Ladder, SuryaHub, Fuzen); policy shifts | **Medium-High:** Pure SaaS caps early; needs subsidy/DISCOM working-capital bridge financing & procurement |
| **3. Construction Sub-Contractor MB & RA-Bill Evidence Copilot** | Mid-size civil, MEP, facade & interiors sub-contractors | Paper Measurement Books (MB), lost WhatsApp proof of hidden work, 30–60 day Running Account (RA) bill delays | Offline BOQ dimension entry + floor-pinned photo/voice proof before work is covered | Govt/PWD paper M-Book mandates; builder payment politics | **High if fintech-enabled:** Huge TAM, but requires converting verified RA bills into invoice discounting / material credit |
| **4. Hub-and-Spoke Diagnostic & Cold-Chain Sample Custody OS** | Regional path-lab hubs (10–150 collection centers) & biologics distributors | 5–8% sample rejection from 40°C transit excursions, separated TRFs/vials, basement dead zones, nightly cash/UPI disputes | Offline barcode/TRF OCR + BLE icebox temp logger sync + shift cash/UPI lock | LIS incumbents (CrelioHealth, MocDoc) bundling logistics | **Medium (unless horizontal):** Must expand beyond labs into clinical trials, IVF, and specialty cold-chain |

---

## Candidate 1: MSME Job-Work "Gate-to-Tally" Challan & ITC-04 Network *(Top Pick)*

- **Customer:** Discrete manufacturing, auto-component, casting/forging, and textile MSMEs (₹10–250 Cr turnover) in hubs like Pune-PCMC, Rajkot, Coimbatore, Tiruppur, Ludhiana, Faridabad, and Surat—plus the 10–60 small *karkhanas* (job-workers) each factory sends material to.
- **Painful Problem Today:** Under CGST Section 143, factories send raw materials/WIP to external job-workers (for CNC turning, plating, heat treatment, dyeing, knitting) under Rule-55 Delivery Challans without paying GST. If inputs aren't returned within **1 year** (or **3 years** for capital goods) and reconciled in **Form ITC-04**, the dispatch becomes a **deemed supply** triggering full GST + 18–24% interest. Today, gatekeepers write paper challans, snap blurry lorry receipts on WhatsApp, lose track of partial returns and scrap ratios, and Tally operators scramble before April 25 / October 25 deadlines.
- **Why React Native:** Full ERPs (TranZact, ERPDrive, Odoo) fail at the inter-company boundary because a 6-machine job-worker won't touch a desktop ERP—they run on a ₹12k Android phone and WhatsApp. React Native gives one codebase for budget Android devices at the factory gate and iOS devices for promoters, handling offline SQLite caching, camera OCR, vernacular voice notes, and WhatsApp-linked confirmation flows.
- **Simplest Production Version:**
  - Factory gatekeeper scans/creates a Rule-55 challan (or snaps paper challan via OCR) and logs dispatch photos/weights.
  - System starts the 365-day ITC-04 aging clock and sends a WhatsApp link/push to the job-worker for 1-tap receipt confirmation.
  - On return, gatekeeper logs good pieces + scrap/rework photos + voice note; system exports Tally Prime XML and GST ITC-04-ready sheets.
- **Honest Risks & Market Size:**
  - *Risks:* Job-workers sometimes benefit from opaque scrap accounting and may resist; factory owners resist changing Tally workflows if data entry feels extra.
  - *Market Size:* Hundreds of thousands of GST-registered manufacturers and job-workers across India. Pure SaaS at ₹5k–₹15k/mo is solid, and the multi-company ledger unlocks TReDS invoice discounting, raw-material credit, and idle-capacity matching.

---

## Candidate 2: Rooftop Solar EPC Field-to-Subsidy & DISCOM Commissioning OS

- **Customer:** Regional solar EPCs (10–200 installs/month) executing PM Surya Ghar residential and C&I rooftop installations across Gujarat, Maharashtra, Rajasthan, UP, MP, Kerala, and Tamil Nadu.
- **Painful Problem Today:** Residential subsidies (up to ₹78,000) require strict **DCR (Domestic Content Requirement)** and **ALMM** panel verification, exact serial-number mapping, Aadhaar-vs-electricity-bill name consistency, sanctioned-load checks, and DISCOM-specific geo-tagged photos (earthing pits, LA, ACDB/DCDB, inverter screen). Field crews on rooftops with poor signal routinely swap panels during stockouts or shoot blurry photos, causing portal rejections that freeze 20–40% of the EPC's payout for 4–8 weeks.
- **Why React Native:** Crews work on concrete/rural rooftops offline. Requires offline-first queue, camera barcode/OCR for module/inverter serials and utility bills, guided camera frame overlays with on-device blur checks, and watermarked EXIF geo-tags.
- **Simplest Production Version:** Offline site-survey & commissioning checklist app with pre-built validation rules for top 5 state DISCOMs + DCR barcode scan lock + auto-assembled PDF/portal packet.
- **Honest Risks & Market Size:**
  - *Risks:* **Solar Ladder, SuryaHub, Fuzen Solar CRM, techHind, and Arka360** already target Indian solar EPCs. Residential subsidy rules can shift or sunset.
  - *Market Size:* ~15k–25k active Indian EPCs; pure SaaS is likely capped around $20–35M ARR unless you layer **subsidy bridge financing** or **DCR supply procurement**.

---

## Candidate 3: Construction Sub-Contractor Measurement Book (MB) & RA-Bill Evidence Copilot

- **Customer:** Mid-size Indian civil, MEP, waterproofing, facade, and interior sub-contractors (₹5–200 Cr revenue) working under builders, GCs, and PMCs.
- **Painful Problem Today:** PagarBook handles labor attendance and Powerplay handles basic site tasks/GRNs, yet sub-contractor **Running Account (RA) bills** still stall 30–60 days. Site engineers jot L×B×D measurements in paper notebooks, send unorganized photos on WhatsApp, fail to document hidden work (rebar, conduits, waterproofing) before concrete/plaster covers it, and lose days reconciling cumulative BOQ quantities, non-BOQ variations, retention money, TDS, and free-issue material (cement/steel) deductions in Excel.
- **Why React Native:** Engineers walk basements, trenches, and high-rise slabs with zero signal. React Native enables offline BOQ-linked dimension logging, floor-plan/location-tagged photos, and vernacular voice notes that compile straight into cumulative RA bill drafts and variation alerts.
- **Simplest Production Version:** Import project BOQ CSV → site engineer logs daily L×B×D progress + mandatory geo-tagged photo per line item offline → office exports cumulative RA bill & variance PDF/Excel.
- **Honest Risks & Market Size:**
  - *Risks:* Government/PSU projects (CPWD/PWD) legally insist on physical/departmental M-Books; private builders often delay payments regardless of documentation quality.
  - *Market Size:* Massive underlying economy, but high onboarding/support cost per contractor; billion-dollar scale requires becoming the underwriting/credit layer for contractor receivables.

---

## Candidate 4: Hub-and-Spoke Diagnostic Lab & Cold-Chain Sample Custody OS

- **Customer:** Regional diagnostic chains and central pathology hubs managing 10–150 collection centers/hospital tie-ups via bike runners, plus specialty cold-chain pharma/biologics distributors.
- **Painful Problem Today:** Even with LIS apps (CrelioHealth, MocDoc), independent spoke-to-hub runner logistics breaks down in Indian conditions: dead zones in apartment basements, separated paper TRFs (Test Requisition Forms) and barcoded vials, unmonitored 40°C icebox temperature spikes causing 5–8% sample hemolysis/rejections, landmark-only addresses, and nightly cash/UPI split-payment reconciliation fights between runners and lab accountants.
- **Why React Native:** Runs on runners' low-end Android phones while pairing over **BLE** with ₹800–₹1,500 reusable Bluetooth temperature loggers inside sample boxes, scanning vial barcodes + paper TRFs offline, and locking cash/UPI settlement at shift end.
- **Simplest Production Version:** Spoke handover & runner chain-of-custody app: batch-scan vials + photo TRF → passive BLE temp-log sync on drop-off → hub mismatch alerts + runner cash/UPI day-end ledger.
- **Honest Risks & Market Size:**
  - *Risks:* LIS incumbents (CrelioHealth, MocDoc) can ship basic runner improvements; standalone Indian path-lab logistics SaaS has a moderate ceiling unless you expand into clinical trials, IVF/organ transport, and specialty pharma cold-chain.
