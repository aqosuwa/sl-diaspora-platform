// Starting data for Diaspora Connect. Used as-is when the site runs without a
// backend, and turned into supabase/seed.sql by scripts/build-seed.mjs.

export const REFERRAL_CATEGORIES = [
  "Immigration Lawyer",
  "Family Lawyer",
  "Employment Lawyer",
  "GP / Doctor",
  "Dentist",
  "Mental Health / Therapist",
  "Accountant",
  "Financial Adviser",
  "Other",
];

// Words people search with, mapped to the categories they mean.
export const CATEGORY_KEYWORDS = {
  "Immigration Lawyer": ["lawyer", "solicitor", "barrister", "immigration", "visa", "asylum", "legal"],
  "Family Lawyer": ["lawyer", "solicitor", "barrister", "family", "divorce", "custody", "legal"],
  "Employment Lawyer": ["lawyer", "solicitor", "employment", "work", "dismissal", "legal"],
  "GP / Doctor": ["doctor", "gp", "medical", "health", "clinic", "physician"],
  Dentist: ["dentist", "dental", "teeth"],
  "Mental Health / Therapist": ["therapist", "therapy", "counsellor", "counselling", "mental", "psychologist", "wellbeing"],
  Accountant: ["accountant", "accounting", "tax", "bookkeeping", "self-assessment"],
  "Financial Adviser": ["financial", "adviser", "advisor", "mortgage", "pension", "investment", "money"],
  Other: [],
};

export const JOB_CATEGORIES = [
  "Healthcare",
  "Hospitality",
  "Transport & Logistics",
  "Admin & Office",
  "Retail",
  "Construction & Trades",
  "Education",
  "IT & Tech",
];

export const UK_CITIES = [
  "London",
  "Manchester",
  "Birmingham",
  "Leeds",
  "Leicester",
  "Bristol",
  "Liverpool",
  "Nottingham",
  "Sheffield",
  "Coventry",
  "Cardiff",
  "Glasgow",
];

export const SL_CITIES = ["Freetown", "Bo", "Kenema", "Makeni", "Koidu", "Waterloo"];

export const COUNTRIES = ["United Kingdom", "Sierra Leone"];

export function citiesFor(country) {
  return country === "Sierra Leone" ? SL_CITIES : UK_CITIES;
}

export const seedMembers = [
  {
    id: "mem_1",
    fullName: "Aminata Kamara",
    email: "aminata.kamara@example.com",
    city: "London",
    phone: "+44 7700 900111",
    isYouth: false,
    isProfessional: false,
    verificationStatus: "verified",
    joinedAt: "2026-07-02T09:00:00.000Z",
    idRef: "SL-PASS-884213",
  },
  {
    id: "mem_2",
    fullName: "Mohamed Bangura",
    email: "m.bangura@example.com",
    city: "Manchester",
    phone: "+44 7700 900222",
    isYouth: true,
    isProfessional: false,
    verificationStatus: "verified",
    joinedAt: "2026-08-11T09:00:00.000Z",
    idRef: "SL-PASS-991022",
  },
  {
    id: "mem_3",
    fullName: "Fatmata Sesay",
    email: "fatmata.sesay@example.com",
    city: "Birmingham",
    phone: "+44 7700 900333",
    isYouth: false,
    isProfessional: false,
    verificationStatus: "pending",
    joinedAt: "2026-10-01T09:00:00.000Z",
    idRef: "SL-PASS-110983",
  },
];

export const seedProfessionals = [
  {
    id: "pro_1",
    fullName: "Barrister Ibrahim Koroma",
    category: "Immigration Lawyer",
    specialisms: [
      "Indefinite leave to remain",
      "Spouse visas",
      "Asylum appeals"
    ],
    firm: "Koroma & Associates",
    city: "London",
    country: "United Kingdom",
    bio: "15 years practising UK immigration and asylum law; works regularly with the SL diaspora community.",
    verificationStatus: "verified",
    availability: "available",
    email: "ibrahim.koroma@example.com",
    phone: "+44 20 7946 0101",
    regulator: "Bar Standards Board",
    registrationNumber: "BSB-482110",
    yearsExperience: 15,
    languages: [
      "English",
      "Krio",
      "Temne"
    ],
    standardFee: 250,
    platformFee: 180,
    feeUnit: "per consultation"
  },
  {
    id: "pro_2",
    fullName: "Dr. Isata Conteh",
    category: "GP / Doctor",
    specialisms: [
      "Family medicine",
      "Women's health",
      "Migrant health"
    ],
    firm: "Conteh Family Practice",
    city: "Manchester",
    country: "United Kingdom",
    bio: "GP with a special interest in diaspora and migrant health. Private appointments alongside NHS work.",
    verificationStatus: "verified",
    availability: "available",
    email: "isata.conteh@example.com",
    phone: "+44 161 496 0202",
    regulator: "GMC",
    registrationNumber: "GMC-7012345",
    yearsExperience: 11,
    languages: [
      "English",
      "Krio",
      "Mende"
    ],
    standardFee: 120,
    platformFee: 85,
    feeUnit: "per private appointment"
  },
  {
    id: "pro_3",
    fullName: "Abu Bakarr Jalloh",
    category: "Accountant",
    specialisms: [
      "Self-assessment",
      "Small business accounts",
      "VAT"
    ],
    firm: "Jalloh Accounting Services",
    city: "London",
    country: "United Kingdom",
    bio: "Chartered accountant supporting diaspora-owned small businesses and self-assessment filings.",
    verificationStatus: "verified",
    availability: "available",
    email: "abubakarr.jalloh@example.com",
    phone: "+44 20 7946 0303",
    regulator: "ICAEW",
    registrationNumber: "ICAEW-8833012",
    yearsExperience: 9,
    languages: [
      "English",
      "Krio",
      "Fula"
    ],
    standardFee: 200,
    platformFee: 140,
    feeUnit: "per tax return"
  },
  {
    id: "pro_4",
    fullName: "Yeama Thorlu-Bangura",
    category: "Family Lawyer",
    specialisms: [
      "Divorce",
      "Child arrangements",
      "Domestic abuse orders"
    ],
    firm: "Thorlu-Bangura Legal",
    city: "Birmingham",
    country: "United Kingdom",
    bio: "Family law solicitor handling divorce, custody and domestic matters.",
    verificationStatus: "verified",
    availability: "limited",
    email: "yeama.tb@example.com",
    phone: "+44 121 496 0404",
    regulator: "SRA",
    registrationNumber: "SRA-615204",
    yearsExperience: 13,
    languages: [
      "English",
      "Krio"
    ],
    standardFee: 220,
    platformFee: 160,
    feeUnit: "per consultation"
  },
  {
    id: "pro_5",
    fullName: "Dr. Musu Fofanah",
    category: "Mental Health / Therapist",
    specialisms: [
      "Anxiety",
      "Resettlement stress",
      "Bereavement"
    ],
    firm: "Fofanah Wellbeing Practice",
    city: "London",
    country: "United Kingdom",
    bio: "Counselling psychologist with experience supporting diaspora and resettlement-related stress.",
    verificationStatus: "pending",
    availability: "available",
    email: "musu.fofanah@example.com",
    phone: "+44 20 7946 0505",
    regulator: "HCPC",
    registrationNumber: "PYL-034512",
    yearsExperience: 8,
    languages: [
      "English",
      "Krio",
      "Mende"
    ],
    standardFee: 90,
    platformFee: 60,
    feeUnit: "per session"
  },
  {
    id: "pro_6",
    fullName: "Dr. Alhaji Turay",
    category: "GP / Doctor",
    specialisms: [
      "General practice",
      "Malaria and tropical medicine"
    ],
    firm: "Turay Medical Clinic",
    city: "Freetown",
    country: "Sierra Leone",
    bio: "General practitioner in Freetown supporting diaspora members with family healthcare needs back home.",
    verificationStatus: "verified",
    availability: "available",
    email: "alhaji.turay@example.com",
    phone: "+232 76 000 606",
    regulator: "SL Medical and Dental Council",
    registrationNumber: "SLMDC-2231",
    yearsExperience: 17,
    languages: [
      "English",
      "Krio",
      "Temne"
    ],
    standardFee: 40,
    platformFee: 30,
    feeUnit: "per appointment"
  },
  {
    id: "pro_7",
    fullName: "Solicitor Hawa Kargbo",
    category: "Family Lawyer",
    specialisms: [
      "Land and property",
      "Inheritance",
      "Family matters"
    ],
    firm: "Kargbo Chambers",
    city: "Freetown",
    country: "Sierra Leone",
    bio: "Handles land, inheritance and family matters in Sierra Leone for diaspora clients abroad.",
    verificationStatus: "verified",
    availability: "available",
    email: "hawa.kargbo@example.com",
    phone: "+232 77 000 707",
    regulator: "Sierra Leone Bar Association",
    registrationNumber: "SLBA-1187",
    yearsExperience: 12,
    languages: [
      "English",
      "Krio",
      "Limba"
    ],
    standardFee: 150,
    platformFee: 110,
    feeUnit: "per consultation"
  },
  {
    id: "pro_8",
    fullName: "Mohamed Lamin Kamara",
    category: "Accountant",
    specialisms: [
      "Property income",
      "Business registration"
    ],
    firm: "Kamara & Partners Accounting",
    city: "Bo",
    country: "Sierra Leone",
    bio: "Chartered accountant supporting diaspora-owned property and business interests in Sierra Leone.",
    verificationStatus: "pending",
    availability: "available",
    email: "mohamed.kamara@example.com",
    phone: "+232 78 000 808",
    regulator: "ICASL",
    registrationNumber: "ICASL-0419",
    yearsExperience: 10,
    languages: [
      "English",
      "Krio",
      "Mende"
    ],
    standardFee: 80,
    platformFee: 60,
    feeUnit: "per engagement"
  },
  {
    id: "pro_9",
    fullName: "Solicitor Fatima Sesay",
    category: "Immigration Lawyer",
    specialisms: [
      "Student visas",
      "Skilled worker visas",
      "Citizenship"
    ],
    firm: "Sesay Immigration Law",
    city: "London",
    country: "United Kingdom",
    bio: "Solicitor focused on work and study routes, settlement and British citizenship applications.",
    verificationStatus: "verified",
    availability: "available",
    email: "fatima.sesay@example.com",
    phone: "+44 20 7946 0909",
    regulator: "SRA",
    registrationNumber: "SRA-702233",
    yearsExperience: 7,
    languages: [
      "English",
      "Krio"
    ],
    standardFee: 200,
    platformFee: 140,
    feeUnit: "per consultation"
  },
  {
    id: "pro_10",
    fullName: "Barrister Joseph Bangura",
    category: "Immigration Lawyer",
    specialisms: [
      "Appeals and tribunals",
      "Judicial review",
      "Deportation"
    ],
    firm: "Bangura Chambers",
    city: "London",
    country: "United Kingdom",
    bio: "Barrister representing clients at the First-tier and Upper Tribunal.",
    verificationStatus: "verified",
    availability: "limited",
    email: "joseph.bangura@example.com",
    phone: "+44 20 7946 1010",
    regulator: "Bar Standards Board",
    registrationNumber: "BSB-519044",
    yearsExperience: 19,
    languages: [
      "English",
      "Krio",
      "Temne"
    ],
    standardFee: 350,
    platformFee: 260,
    feeUnit: "per consultation"
  },
  {
    id: "pro_11",
    fullName: "Solicitor Aminata Koroma",
    category: "Immigration Lawyer",
    specialisms: [
      "Family visas",
      "EU settlement",
      "Visitor visas"
    ],
    firm: "Koroma Legal Manchester",
    city: "Manchester",
    country: "United Kingdom",
    bio: "Helps families in the North West with visa, settlement and visitor applications.",
    verificationStatus: "verified",
    availability: "available",
    email: "aminata.koroma@example.com",
    phone: "+44 161 496 1111",
    regulator: "SRA",
    registrationNumber: "SRA-688120",
    yearsExperience: 6,
    languages: [
      "English",
      "Krio",
      "Mende"
    ],
    standardFee: 180,
    platformFee: 125,
    feeUnit: "per consultation"
  },
  {
    id: "pro_12",
    fullName: "Dr. Sahr Mansaray",
    category: "GP / Doctor",
    specialisms: [
      "Men's health",
      "Diabetes",
      "Travel medicine"
    ],
    firm: "Mansaray Private Clinic",
    city: "London",
    country: "United Kingdom",
    bio: "Private GP offering same-week appointments, health checks and travel vaccinations.",
    verificationStatus: "verified",
    availability: "available",
    email: "sahr.mansaray@example.com",
    phone: "+44 20 7946 1212",
    regulator: "GMC",
    registrationNumber: "GMC-7098812",
    yearsExperience: 14,
    languages: [
      "English",
      "Krio",
      "Kono"
    ],
    standardFee: 110,
    platformFee: 80,
    feeUnit: "per private appointment"
  },
  {
    id: "pro_13",
    fullName: "Dr. Kadiatu Kamara",
    category: "GP / Doctor",
    specialisms: [
      "Children's health",
      "Sickle cell",
      "Family medicine"
    ],
    firm: "Kamara Family Clinic",
    city: "Manchester",
    country: "United Kingdom",
    bio: "Private family doctor with a focus on children's health and sickle cell care.",
    verificationStatus: "verified",
    availability: "available",
    email: "kadiatu.kamara@example.com",
    phone: "+44 161 496 1313",
    regulator: "GMC",
    registrationNumber: "GMC-7120456",
    yearsExperience: 9,
    languages: [
      "English",
      "Krio",
      "Temne"
    ],
    standardFee: 115,
    platformFee: 80,
    feeUnit: "per private appointment"
  },
  {
    id: "pro_14",
    fullName: "Dr. Foday Kanu",
    category: "GP / Doctor",
    specialisms: [
      "General practice",
      "Hypertension"
    ],
    firm: "Leicester Wellbeing Clinic",
    city: "Leicester",
    country: "United Kingdom",
    bio: "Private GP in Leicester, evening and weekend appointments available.",
    verificationStatus: "verified",
    availability: "available",
    email: "foday.kanu@example.com",
    phone: "+44 116 496 1414",
    regulator: "GMC",
    registrationNumber: "GMC-7065501",
    yearsExperience: 12,
    languages: [
      "English",
      "Krio"
    ],
    standardFee: 100,
    platformFee: 70,
    feeUnit: "per private appointment"
  },
  {
    id: "pro_15",
    fullName: "Solicitor Ramatu Bah",
    category: "Immigration Lawyer",
    specialisms: [
      "Settlement",
      "Spouse visas"
    ],
    firm: "Bah & Co Solicitors",
    city: "Leicester",
    country: "United Kingdom",
    bio: "Immigration solicitor serving the East Midlands.",
    verificationStatus: "verified",
    availability: "available",
    email: "ramatu.bah@example.com",
    phone: "+44 116 496 1515",
    regulator: "SRA",
    registrationNumber: "SRA-711340",
    yearsExperience: 5,
    languages: [
      "English",
      "Krio",
      "Fula"
    ],
    standardFee: 170,
    platformFee: 120,
    feeUnit: "per consultation"
  },
  {
    id: "pro_16",
    fullName: "Abdul Conteh",
    category: "Accountant",
    specialisms: [
      "Payroll",
      "Company accounts",
      "Self-assessment"
    ],
    firm: "Conteh Accounts Bristol",
    city: "Bristol",
    country: "United Kingdom",
    bio: "Accountant for sole traders and small companies across the South West.",
    verificationStatus: "verified",
    availability: "available",
    email: "abdul.conteh@example.com",
    phone: "+44 117 496 1616",
    regulator: "ACCA",
    registrationNumber: "ACCA-2290318",
    yearsExperience: 8,
    languages: [
      "English",
      "Krio"
    ],
    standardFee: 180,
    platformFee: 130,
    feeUnit: "per tax return"
  },
  {
    id: "pro_17",
    fullName: "Solicitor Marie Sesay",
    category: "Employment Lawyer",
    specialisms: [
      "Unfair dismissal",
      "Discrimination",
      "Settlement agreements"
    ],
    firm: "Sesay Employment Law",
    city: "Birmingham",
    country: "United Kingdom",
    bio: "Employment solicitor advising employees on disputes and settlement agreements.",
    verificationStatus: "verified",
    availability: "available",
    email: "marie.sesay@example.com",
    phone: "+44 121 496 1717",
    regulator: "SRA",
    registrationNumber: "SRA-694251",
    yearsExperience: 10,
    languages: [
      "English",
      "Krio"
    ],
    standardFee: 210,
    platformFee: 150,
    feeUnit: "per consultation"
  },
  {
    id: "pro_18",
    fullName: "Christiana Williams",
    category: "Mental Health / Therapist",
    specialisms: [
      "Young people",
      "Identity and belonging",
      "Family therapy"
    ],
    firm: "Williams Counselling",
    city: "Leeds",
    country: "United Kingdom",
    bio: "Counsellor working with second-generation young people and families.",
    verificationStatus: "verified",
    availability: "available",
    email: "christiana.williams@example.com",
    phone: "+44 113 496 1818",
    regulator: "BACP",
    registrationNumber: "BACP-391204",
    yearsExperience: 6,
    languages: [
      "English",
      "Krio"
    ],
    standardFee: 70,
    platformFee: 50,
    feeUnit: "per session"
  },
];

export const seedJobs = [
  {
    id: "job_1",
    title: "Registered Nurse — Elderly Care",
    company: "Riverside Care Home",
    city: "London",
    category: "Healthcare",
    type: "Full-time",
    salary: "£28,000–£34,000",
    postedAt: "2026-09-20T09:00:00.000Z",
    status: "published",
    description:
      "Riverside Care Home is looking for a registered nurse to join our elderly care team. NMC registration required.",
  },
  {
    id: "job_2",
    title: "Warehouse Operative",
    company: "Northgate Logistics",
    city: "Manchester",
    category: "Transport & Logistics",
    type: "Full-time",
    salary: "£11.50/hr",
    postedAt: "2026-09-25T09:00:00.000Z",
    status: "published",
    description:
      "Picking, packing and loading in a fast-paced distribution centre. Immediate start available.",
  },
  {
    id: "job_3",
    title: "Front Desk Administrator",
    company: "Crescent Medical Centre",
    city: "Birmingham",
    category: "Admin & Office",
    type: "Part-time",
    salary: "£10.90/hr",
    postedAt: "2026-10-02T09:00:00.000Z",
    status: "published",
    description:
      "Reception and admin support for a busy GP practice. Customer service experience preferred.",
  },
  {
    id: "job_4",
    title: "Hotel Night Porter",
    company: "The Albany Hotel",
    city: "Leeds",
    category: "Hospitality",
    type: "Part-time",
    salary: "£11.20/hr",
    postedAt: "2026-10-05T09:00:00.000Z",
    status: "pending",
    description:
      "Overnight porter cover for a boutique city-centre hotel. Weekend availability required.",
  },
];

export const seedBusinesses = [
  {
    id: "biz_1",
    name: "Freetown Kitchen",
    category: "Restaurant / Food",
    city: "London",
    description: "Authentic Sierra Leonean cuisine — cassava leaves, jollof, and grilled fish.",
    status: "published",
  },
  {
    id: "biz_2",
    name: "Salone Hair & Beauty",
    category: "Beauty & Hair",
    city: "Manchester",
    description: "Braiding, natural hair care, and beauty treatments.",
    status: "published",
  },
  {
    id: "biz_3",
    name: "Kono Gold Imports",
    category: "Retail",
    city: "Birmingham",
    description: "West African groceries, fabrics, and imported goods.",
    status: "pending",
  },
];

export const seedConsularCases = [
  {
    id: "case_1",
    memberId: "mem_1",
    type: "Passport Renewal",
    caseRef: "PSP-2026-4821",
    status: "Processing",
    submittedAt: "2026-09-10T09:00:00.000Z",
    payment: {
      method: "orange",
      methodName: "Orange Money",
      amount: 95,
      currency: "GBP",
      receiptNo: "RCT-2026-482100",
      paidAt: "2026-09-10T09:02:00.000Z",
      status: "Paid",
      detail: "Orange Money ••• 456",
    },
    timeline: [
      { status: "Submitted", at: "2026-09-10T09:00:00.000Z", note: "Application received. Payment of £95.00 confirmed (RCT-2026-482100)." },
      { status: "Under Review", at: "2026-09-14T09:00:00.000Z", note: "Documents checked." },
      { status: "Processing", at: "2026-09-21T09:00:00.000Z", note: "Sent to Freetown for issuance." },
    ],
  },
];

export const seedReferrals = [
  {
    id: "ref_1",
    memberId: "mem_1",
    category: "Immigration Lawyer",
    country: "United Kingdom",
    city: "London",
    urgency: "routine",
    hardship: false,
    description: "Need advice on renewing indefinite leave to remain documentation.",
    status: "Matched",
    submittedAt: "2026-09-05T09:00:00.000Z",
    sentTo: 3,
    offers: [
      { professionalId: "pro_1", at: "2026-09-06T10:00:00.000Z", price: 180, proBono: false, note: "Happy to review your documents in a 1-hour consultation.", status: "chosen" },
      { professionalId: "pro_9", at: "2026-09-06T15:30:00.000Z", price: 140, proBono: false, note: "I can see you this week.", status: "not chosen" },
    ],
    declinedBy: [],
    matchedProfessionalId: "pro_1",
    matchedAt: "2026-09-08T09:00:00.000Z",
    professionalContact: { fullName: "Barrister Ibrahim Koroma", firm: "Koroma & Associates", email: "ibrahim.koroma@example.com", phone: "+44 20 7946 0101", city: "London" },
    payment: { status: "Paid", amount: 180, currency: "GBP", method: "card", methodName: "Visa / Mastercard", receiptNo: "RCT-2026-118204", paidAt: "2026-09-08T09:00:00.000Z", serviceFeePercent: 20, serviceFee: 36, payout: 144 },
    timeline: [
      { status: "Open", at: "2026-09-05T09:00:00.000Z", note: "Request sent confidentially to 3 verified immigration lawyers in London." },
      { status: "Offers received", at: "2026-09-06T10:00:00.000Z", note: "Barrister Ibrahim Koroma accepted your request." },
      { status: "Matched", at: "2026-09-08T09:00:00.000Z", note: "You chose Barrister Ibrahim Koroma. Contact details are now shared with both of you." },
    ],
  },
];

export const seedEvents = [
  {
    id: "evt_1",
    title: "Sierra Leone Independence Day Celebration",
    date: "2027-04-27",
    city: "London",
    country: "United Kingdom",
    category: "Cultural",
    description: "Community celebration marking Sierra Leone's Independence Day — music, food, and cultural displays.",
  },
  {
    id: "evt_2",
    title: "Diaspora Business & Investment Forum",
    date: "2026-11-14",
    city: "Manchester",
    country: "United Kingdom",
    category: "Business",
    description: "A forum connecting UK-based diaspora entrepreneurs with investment opportunities back home.",
  },
  {
    id: "evt_3",
    title: "Krio Language & Culture Evening",
    date: "2026-11-29",
    city: "Birmingham",
    country: "United Kingdom",
    category: "Youth",
    description: "An evening of Krio language basics, storytelling, and music for second-generation youth.",
  },
  {
    id: "evt_4",
    title: "Diaspora Homecoming Festival",
    date: "2026-12-18",
    city: "Freetown",
    country: "Sierra Leone",
    category: "Cultural",
    description: "An annual homecoming festival welcoming diaspora families back for the holiday season — music, food, and heritage tours.",
  },
  {
    id: "evt_5",
    title: "Diaspora Investment & Land Summit",
    date: "2027-02-20",
    city: "Freetown",
    country: "Sierra Leone",
    category: "Business",
    description: "A summit on land acquisition, property law, and investment opportunities for diaspora members looking to build or invest back home.",
  },
];

export const seedYouthPosts = [
  {
    id: "yp_1",
    memberId: "mem_2",
    title: "Looking for a mentor in engineering",
    body: "Second-year student in Manchester. Would love to hear from anyone working in engineering or tech about how they got started.",
    createdAt: "2026-10-03T10:00:00.000Z",
  },
  {
    id: "yp_2",
    memberId: "mem_1",
    title: "Krio conversation group — who's in?",
    body: "Thinking of starting a casual weekly Krio conversation group online so younger members can practise. Reply if you'd join.",
    createdAt: "2026-10-06T18:30:00.000Z",
  },
];

export const seedNews = [
  {
    id: "news_1",
    title: "Commission extends passport renewal processing hours",
    date: "2026-10-01",
    excerpt:
      "To reduce backlog, the Commission has extended processing hours for passport renewal applications submitted through the platform.",
  },
  {
    id: "news_2",
    title: "New verified business directory now open for applications",
    date: "2026-09-18",
    excerpt:
      "SL-owned businesses across the UK can now apply to be listed in the platform's verified business directory.",
  },
];
