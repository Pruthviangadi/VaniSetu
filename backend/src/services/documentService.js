import { GoogleGenAI, Type } from "@google/genai";

const EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    documentType: { type: Type.STRING, description: "Type of card or document, e.g. Demo Health ID, Sample Voter ID, Prescription" },
    fullName: { type: Type.STRING, description: "Person full name printed on the document, or empty string if unreadable" },
    age: { type: Type.STRING, description: "Age or estimated age from DOB in years, or empty string" },
    gender: { type: Type.STRING, description: "Gender if visible, or empty string" },
    village: { type: Type.STRING, description: "Village, locality, or street address, or empty string" },
    taluk: { type: Type.STRING, description: "Taluk or block if visible, or empty string" },
    district: { type: Type.STRING, description: "District or city if visible, or empty string" },
    documentNumber: { type: Type.STRING, description: "ID number printed on the document (masked or dummy), or empty string" },
    confidence: { type: Type.NUMBER, description: "Extraction confidence from 0.0 to 1.0" },
    notes: { type: Type.STRING, description: "Brief note on legibility or lighting quality" },
  },
  required: ["documentType", "fullName", "confidence", "notes"],
};

export function crossCheckWithForm(extracted, currentForm) {
  const fieldsToCompare = ["fullName", "village", "district", "age", "gender"];
  const matches = [];
  const mismatches = [];
  const newFields = {};

  for (const field of fieldsToCompare) {
    const docVal = String(extracted[field] || "").trim();
    const formVal = String(currentForm?.[field] || "").trim();
    if (!docVal) continue;

    if (!formVal) {
      newFields[field] = docVal;
    } else if (docVal.toLowerCase() === formVal.toLowerCase()) {
      matches.push({ field, value: docVal });
    } else {
      mismatches.push({ field, formValue: formVal, documentValue: docVal });
    }
  }

  if (extracted.documentType && !currentForm?.documentType) {
    newFields.documentType = extracted.documentType;
  }
  if (extracted.documentNumber && !currentForm?.documentNumber) {
    newFields.documentNumber = extracted.documentNumber;
  }

  return {
    matches,
    mismatches,
    newFields,
    requiresUserConfirmation: true,
    disclaimer:
      "Prototype extraction only: user-confirmed document details, not government-authorized identity verification.",
  };
}

export async function extractDocumentFields({ imageBase64, mimeType = "image/jpeg", currentForm = {} }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return {
      mode: "simulation",
      extracted: {
        documentType: "Demo Sample ID Card",
        fullName: currentForm.fullName || "Pruthvi Gowda",
        age: currentForm.age ? String(currentForm.age) : "32",
        gender: currentForm.gender || "Male",
        village: currentForm.village || "Lakshmeshwar",
        taluk: currentForm.taluk || "Shirahatti",
        district: currentForm.district || "Gadag",
        documentNumber: "DEMO-KA-8842",
        confidence: 0.94,
        notes: "Simulated extraction (set GEMINI_API_KEY in backend/.env for live Gemini Vision OCR).",
      },
      crossCheck: null,
    };
  }

  const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_VISION_MODEL || "gemini-2.5-flash";

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType,
              data: cleanBase64,
            },
          },
          {
            text:
              "Extract visible applicant details from this prototype/demo ID card or prescription for a civic health card form. Return JSON matching the schema. Leave unreadable fields as empty strings.",
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: EXTRACTION_SCHEMA,
      temperature: 0.1,
    },
  });

  const parsed = JSON.parse(response.text || "{}");
  const crossCheck = crossCheckWithForm(parsed, currentForm);

  return {
    mode: "gemini-vision",
    extracted: parsed,
    crossCheck,
  };
}

