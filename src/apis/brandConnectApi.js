const BASE_URL = import.meta.env.VITE_BASE_URL;

export const submitBrandRegistration = async (form, token) => {
  const response = await fetch(`${BASE_URL}/brand-connect/brands`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(form),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || result.errors?.[0]?.msg || "Submission failed");
  }
  return result;
};

export const submitBrandProduct = async (form, token) => {
  const response = await fetch(`${BASE_URL}/brand-connect/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(form),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || result.errors?.[0]?.msg || "Submission failed");
  }
  return result;
};

export const submitCelebrationListing = async (form, token) => {
  const response = await fetch(`${BASE_URL}/brand-connect/celebrations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(form),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || result.errors?.[0]?.msg || "Submission failed");
  }
  return result;
};
