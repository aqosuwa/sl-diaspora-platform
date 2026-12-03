// Field schemas that drive the dynamic Consular Services application forms.
// Each case type maps to an ordered list of fields. The form renderer in
// Consular.jsx reads this to build the right form for whatever type is
// selected, and the submitted answers are stored on the case as `details`.

export const CASE_TYPES = [
  "New Passport Application",
  "Passport Renewal",
  "National ID Renewal",
  "Visa Application",
  "Emergency Travel Certificate",
  "Police Clearance Certificate",
  "Birth Certificate",
  "Medical Report",
  "Driving Licence",
];

// Icon shown next to each service.
export function serviceIcon(type) {
  if (type.includes("ID")) return "idcard";
  if (type.startsWith("Police")) return "shield";
  if (type.startsWith("Birth")) return "file";
  if (type.startsWith("Medical")) return "medical";
  if (type.startsWith("Driving")) return "car";
  return "passport";
}

export const VISA_TYPES = ["Tourist", "Business", "Work", "Student", "Diplomatic"];
export const GENDERS = ["Female", "Male"];

const personal = [
  { key: "fullName", label: "Full legal name", type: "text", required: true },
  { key: "dob", label: "Date of birth", type: "date", required: true },
  { key: "placeOfBirth", label: "Place of birth", type: "text", required: true },
  { key: "gender", label: "Gender", type: "select", options: GENDERS, required: true },
];

export const CONSULAR_FORM_SCHEMAS = {
  "New Passport Application": [
    ...personal,
    { key: "fatherName", label: "Father's full name", type: "text", required: true },
    { key: "motherName", label: "Mother's full name", type: "text", required: true },
    { key: "currentAddress", label: "Current UK address", type: "textarea", required: true },
    { key: "contactPhone", label: "Contact phone number", type: "text", required: true },
  ],
  "Passport Renewal": [
    { key: "fullName", label: "Full legal name (as on passport)", type: "text", required: true },
    { key: "oldPassportNumber", label: "Current passport number", type: "text", required: true },
    { key: "oldPassportExpiry", label: "Current passport expiry date", type: "date", required: true },
    { key: "dob", label: "Date of birth", type: "date", required: true },
    { key: "currentAddress", label: "Current UK address", type: "textarea", required: true },
    {
      key: "reasonForRenewal",
      label: "Reason for renewal",
      type: "select",
      options: ["Expiring soon", "Already expired", "Damaged", "Pages full", "Lost or stolen"],
      required: true,
    },
  ],
  "National ID Renewal": [
    { key: "fullName", label: "Full legal name (as on ID card)", type: "text", required: true },
    { key: "idNumber", label: "Current National ID number", type: "text", required: true },
    { key: "idExpiry", label: "Current ID expiry date", type: "date" },
    { key: "dob", label: "Date of birth", type: "date", required: true },
    { key: "placeOfBirth", label: "Place of birth", type: "text", required: true },
    { key: "currentAddress", label: "Current UK address", type: "textarea", required: true },
    { key: "contactPhone", label: "Contact phone number", type: "text", required: true },
    {
      key: "reasonForRenewal",
      label: "Reason for renewal",
      type: "select",
      options: ["Expiring soon", "Already expired", "Damaged", "Lost or stolen", "Change of details"],
      required: true,
    },
  ],
  "Visa Application": [
    { key: "fullName", label: "Full legal name", type: "text", required: true },
    { key: "passportNumber", label: "Passport number", type: "text", required: true },
    { key: "visaType", label: "Visa type", type: "select", options: VISA_TYPES, required: true },
    { key: "travelPurpose", label: "Purpose of travel", type: "textarea", required: true },
    { key: "intendedArrivalDate", label: "Intended arrival date", type: "date", required: true },
    { key: "intendedDepartureDate", label: "Intended departure date", type: "date", required: true },
    { key: "destinationAddress", label: "Address while in Sierra Leone", type: "textarea", required: true },
  ],
  "Emergency Travel Certificate": [
    { key: "fullName", label: "Full legal name", type: "text", required: true },
    { key: "passportNumber", label: "Passport number (if known)", type: "text" },
    { key: "destination", label: "Destination", type: "text", required: true },
    { key: "intendedTravelDate", label: "Intended travel date", type: "date", required: true },
    {
      key: "reasonForEmergency",
      label: "Reason for emergency travel",
      type: "textarea",
      required: true,
      hint: "e.g. bereavement, urgent family matter, lost/stolen passport abroad",
    },
  ],
  "Police Clearance Certificate": [
    { key: "fullName", label: "Full legal name", type: "text", required: true },
    { key: "previousNames", label: "Any other names used", type: "text", hint: "Maiden name, aliases or earlier spellings." },
    { key: "dob", label: "Date of birth", type: "date", required: true },
    { key: "placeOfBirth", label: "Place of birth", type: "text", required: true },
    { key: "documentNumber", label: "Passport or National ID number", type: "text", required: true },
    { key: "lastAddressInSL", label: "Last address in Sierra Leone", type: "textarea", required: true },
    { key: "periodInSL", label: "When you lived there", type: "text", required: true, hint: "e.g. 2008 to 2016" },
    {
      key: "purpose",
      label: "What the certificate is for",
      type: "select",
      options: ["Employment", "Immigration or visa", "Study", "Volunteering", "Adoption or fostering", "Other"],
      required: true,
    },
    { key: "contactPhone", label: "Contact phone number", type: "text", required: true },
  ],
  "Birth Certificate": [
    {
      key: "requestType",
      label: "What you need",
      type: "select",
      options: ["Certified copy of an existing certificate", "First certificate (birth registered but no certificate)", "Late registration of a birth", "Correction of details"],
      required: true,
    },
    { key: "fullName", label: "Full name on the birth record", type: "text", required: true },
    { key: "dob", label: "Date of birth", type: "date", required: true },
    { key: "placeOfBirth", label: "Town and district of birth", type: "text", required: true },
    { key: "fatherName", label: "Father's full name", type: "text", required: true },
    { key: "motherName", label: "Mother's full name (including maiden name)", type: "text", required: true },
    {
      key: "applicantRelationship",
      label: "Who is applying",
      type: "select",
      options: ["The person named on the certificate", "Parent", "Child or next of kin", "Legal representative"],
      required: true,
    },
    { key: "copies", label: "Number of copies", type: "select", options: ["1", "2", "3"], required: true },
  ],
  "Medical Report": [
    { key: "patientName", label: "Patient's full name", type: "text", required: true },
    { key: "dob", label: "Patient's date of birth", type: "date", required: true },
    { key: "hospitalName", label: "Hospital or clinic", type: "text", required: true },
    { key: "hospitalTown", label: "Town or city of the hospital", type: "text", required: true },
    { key: "hospitalNumber", label: "Hospital or patient ID number (if known)", type: "text" },
    { key: "treatmentPeriod", label: "When you were treated", type: "text", required: true, hint: "e.g. March 2019, or 2015 to 2017" },
    {
      key: "purpose",
      label: "What the report is for",
      type: "select",
      options: ["Employment", "Immigration or visa", "Insurance", "Continuing care with a UK doctor", "Legal matter", "Other"],
      required: true,
    },
    {
      key: "applicantRelationship",
      label: "Who is applying",
      type: "select",
      options: ["The patient", "Parent or guardian", "Next of kin", "Legal representative"],
      required: true,
    },
    { key: "consent", label: "I consent to the hospital releasing these medical records to the High Commission for this request.", type: "checkbox", required: true },
  ],
  "Driving Licence": [
    {
      key: "service",
      label: "What you need",
      type: "select",
      options: ["Renew my Sierra Leone licence", "Replace a lost or damaged licence", "Confirmation letter (e.g. for a UK licence exchange)"],
      required: true,
    },
    { key: "fullName", label: "Full name (as on the licence)", type: "text", required: true },
    { key: "dob", label: "Date of birth", type: "date", required: true },
    { key: "licenceNumber", label: "Licence number", type: "text", required: true },
    { key: "licenceExpiry", label: "Licence expiry date", type: "date" },
    { key: "licenceClass", label: "Licence class or category", type: "text", hint: "e.g. B (cars)" },
    { key: "currentAddress", label: "Current UK address", type: "textarea", required: true },
    { key: "contactPhone", label: "Contact phone number", type: "text", required: true },
  ],
};

// Documents applicants are asked to upload with each application type.
const PHOTO = { key: "photo", label: "Passport-standard photo", hint: "Plain light background, face clearly visible.", required: true };
const ADDRESS = { key: "address", label: "Proof of UK address", hint: "Utility bill, bank statement or tenancy agreement from the last 3 months." };

export const REQUIRED_DOCUMENTS = {
  "New Passport Application": [
    { key: "birthCert", label: "Birth certificate", hint: "Scan or clear photo of the full certificate.", required: true },
    PHOTO,
    { ...ADDRESS, required: true },
    { key: "parentId", label: "Parent or guardian ID", hint: "Passport or National ID of a parent (for applicants under 18)." },
  ],
  "Passport Renewal": [
    { key: "oldPassport", label: "Current passport, photo page", hint: "The page with your photo and details.", required: true },
    PHOTO,
    ADDRESS,
    { key: "policeReport", label: "Police report", hint: "Needed only if the passport was lost or stolen." },
  ],
  "National ID Renewal": [
    { key: "oldId", label: "Current National ID card", hint: "Photo of the front and back.", required: true },
    PHOTO,
    { ...ADDRESS, required: true },
  ],
  "Visa Application": [
    { key: "passportPage", label: "Passport, photo page", hint: "Must be valid for at least 6 months.", required: true },
    PHOTO,
    { key: "invitation", label: "Invitation or sponsor letter", hint: "If you are visiting family, a business or an institution." },
    { key: "itinerary", label: "Travel itinerary", hint: "Flight booking or planned dates." },
    { key: "funds", label: "Proof of funds", hint: "Recent bank statement." },
  ],
  "Emergency Travel Certificate": [
    { key: "identity", label: "Proof of identity", hint: "Any passport, ID card or birth certificate, including a copy of a lost passport.", required: true },
    { key: "emergencyProof", label: "Proof of the emergency", hint: "Death certificate, medical letter, ticket or similar.", required: true },
    PHOTO,
    { key: "policeReport", label: "Police report", hint: "If the passport was lost or stolen." },
  ],
  "Police Clearance Certificate": [
    { key: "idPage", label: "Passport or National ID", hint: "Photo page of your passport, or both sides of your ID card.", required: true },
    PHOTO,
    { key: "fingerprints", label: "Fingerprint form", hint: "Only if you've been asked for one. Any UK police station or approved provider can take your prints." },
    { key: "purposeLetter", label: "Letter showing the purpose", hint: "e.g. a job offer or visa request letter, if you have one." },
  ],
  "Birth Certificate": [
    { key: "applicantId", label: "Your passport or National ID", hint: "ID of the person making the request.", required: true },
    { key: "birthRecord", label: "Any existing birth record", hint: "Old certificate, hospital card, baptism record or similar, if you have one." },
    { key: "parentId", label: "Parent's ID", hint: "Needed for late registration or for a child's certificate." },
    { key: "authority", label: "Letter of authority", hint: "If you're applying for someone else." },
  ],
  "Medical Report": [
    { key: "patientId", label: "Patient's passport or National ID", hint: "Photo page or both sides of the card.", required: true },
    { key: "hospitalCard", label: "Hospital card or earlier records", hint: "Anything showing the hospital number or treatment, if you have it." },
    { key: "authority", label: "Signed authority from the patient", hint: "If you're applying for someone else." },
  ],
  "Driving Licence": [
    { key: "licence", label: "Current licence, front and back", hint: "Skip this if the licence was lost." },
    PHOTO,
    { ...ADDRESS, required: true },
    { key: "policeReport", label: "Police report", hint: "If the licence was lost or stolen." },
  ],
};

// The label a field was asked with, for showing a submitted application.
export function fieldLabel(type, key) {
  const fields = CONSULAR_FORM_SCHEMAS[type] || [];
  const found = fields.find((f) => f.key === key);
  if (found) return found.label;
  // "<field>Other" holds what someone typed after choosing "Other".
  if (key.endsWith("Other")) {
    const base = fields.find((f) => f.key === key.slice(0, -5));
    if (base) return `${base.label} (details)`;
  }
  return null;
}
