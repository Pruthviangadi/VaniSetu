export const REQUIRED_FIELDS = [
  "applicationType",
  "fullName",
  "age",
  "village",
  "district",
  "phone",
];

export const ALLOWED_FIELDS = {
  applicationType: { label: "Application Type", type: "string", maxLength: 60 },
  fullName: { label: "Full Name", type: "string", maxLength: 80 },
  age: { label: "Age", type: "number", min: 0, max: 120 },
  gender: { label: "Gender", type: "string", maxLength: 30 },
  village: { label: "Village / Town", type: "string", maxLength: 80 },
  taluk: { label: "Taluk / Block", type: "string", maxLength: 80 },
  district: { label: "District", type: "string", maxLength: 80 },
  phone: { label: "Mobile Number", type: "phone" },
  familySize: { label: "Family Members", type: "number", min: 1, max: 30 },
  incomeBracket: { label: "Annual Income Bracket", type: "string", maxLength: 60 },
  documentType: { label: "Document Type", type: "string", maxLength: 50 },
  documentNumber: { label: "Demo ID Number", type: "string", maxLength: 40 },
};

export function createEmptyFormState(preferredLanguage = "Kannada") {
  return {
    applicationType: "Health Card (Arogya Karnataka / ABHA)",
    fullName: "",
    age: "",
    gender: "",
    village: "",
    taluk: "",
    district: "",
    phone: "",
    familySize: "",
    incomeBracket: "",
    documentType: "",
    documentNumber: "",
    preferredLanguage,
    documentVerified: false,
    documentCrossCheck: null,
    consentGiven: false,
    consentSummary: "",
    status: "Draft",
    applicationId: null,
  };
}

export function getMissingFields(formState) {
  return REQUIRED_FIELDS.filter((field) => {
    const val = formState[field];
    return val === undefined || val === null || String(val).trim() === "";
  });
}

export function validateAndUpdateField(formState, fieldName, rawValue) {
  const spec = ALLOWED_FIELDS[fieldName];
  if (!spec) {
    return {
      ok: false,
      error: `Unknown field '${fieldName}'. Allowed fields: ${Object.keys(ALLOWED_FIELDS).join(", ")}`,
    };
  }

  const trimmed = rawValue === null || rawValue === undefined ? "" : String(rawValue).trim();
  if (!trimmed) {
    return { ok: false, error: `Value for '${fieldName}' cannot be empty.` };
  }

  let normalized = trimmed;

  if (spec.type === "number") {
    const parsed = Number(trimmed.replace(/[^\d.-]/g, ""));
    if (!Number.isFinite(parsed) || parsed < spec.min || parsed > spec.max) {
      return {
        ok: false,
        error: `'${fieldName}' must be a valid number between ${spec.min} and ${spec.max}.`,
      };
    }
    normalized = Math.round(parsed);
  } else if (spec.type === "phone") {
    const digits = trimmed.replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) {
      return {
        ok: false,
        error: `'phone' must contain 10 digits (got '${trimmed}'). Ask the user to repeat their 10-digit mobile number.`,
      };
    }
    normalized = digits;
  } else if (normalized.length > spec.maxLength) {
    normalized = normalized.slice(0, spec.maxLength);
  }

  const nextState = {
    ...formState,
    [fieldName]: normalized,
  };

  return {
    ok: true,
    fieldName,
    value: normalized,
    formState: nextState,
    missingFields: getMissingFields(nextState),
  };
}

export function validateCompleteForm(formState) {
  const missing = getMissingFields(formState);
  const errors = [];

  if (missing.length > 0) {
    errors.push(`Missing required fields: ${missing.join(", ")}`);
  }

  if (formState.phone && !/^\d{10}$/.test(String(formState.phone))) {
    errors.push("Mobile number must be 10 digits.");
  }

  return {
    valid: errors.length === 0,
    missingFields: missing,
    errors,
  };
}

export const GEMINI_FUNCTION_DECLARATIONS = [
  {
    name: "update_form_field",
    description:
      "Update a single field in the beneficiary's health card application form based on what they spoke. Always validate and call immediately as the user provides details.",
    parameters: {
      type: "OBJECT",
      properties: {
        field_name: {
          type: "STRING",
          description:
            "Field key to update. One of: applicationType, fullName, age, gender, village, taluk, district, phone, familySize, incomeBracket, documentType, documentNumber",
        },
        value: {
          type: "STRING",
          description: "Extracted value in clean English/transliterated script suitable for an official form.",
        },
      },
      required: ["field_name", "value"],
    },
  },
  {
    name: "get_missing_fields",
    description: "Check which required fields are still empty on the application form.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "validate_form",
    description: "Validate all collected form fields before doing the spoken read-back consent.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
  {
    name: "read_back_consent",
    description:
      "Record the user's explicit verbal consent after reading back all collected form details and document verification results aloud.",
    parameters: {
      type: "OBJECT",
      properties: {
        consent_given: {
          type: "BOOLEAN",
          description: "True only if the beneficiary explicitly confirmed all details are accurate and consented to submit.",
        },
        spoken_summary: {
          type: "STRING",
          description: "Short summary of the details read back to the user.",
        },
      },
      required: ["consent_given", "spoken_summary"],
    },
  },
  {
    name: "search_scheme_info",
    description:
      "Search approved government health scheme eligibility criteria, required documents, and FAQs using Vertex AI Search.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: {
          type: "STRING",
          description: "Question or keywords about health card eligibility, documents, coverage, or process.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "submit_application",
    description:
      "Submit the completed and user-consented health card application to Cloud Firestore. Call only after validate_form succeeds and read_back_consent has consent_given=true.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
];

