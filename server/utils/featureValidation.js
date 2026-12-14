const fail = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const text = (value, name, max, required = false) => {
  if (value == null && !required) return "";
  if (typeof value !== "string") fail(`${name} must be text`);
  const result = value.trim();
  if ((required && !result) || result.length > max) {
    fail(`${name} must be ${required ? "1" : "0"}–${max} characters`);
  }
  return result;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pagination = (query) => {
  const page = Math.max(
    1,
    Math.min(10000, Number.parseInt(query.page, 10) || 1),
  );
  const limit = Math.max(
    1,
    Math.min(50, Number.parseInt(query.limit, 10) || 20),
  );
  return { page, limit, skip: (page - 1) * limit };
};

const listingInput = (body) => {
  if (
    typeof body.price !== "number" ||
    !Number.isFinite(body.price) ||
    body.price < 0 ||
    body.price > 1e9
  ) {
    fail("Price must be a number between 0 and 1,000,000,000");
  }
  if (!["NPR", "USD", "INR"].includes(body.currency))
    fail("Choose NPR, USD or INR");
  const image = text(body.image, "Image URL", 2000);
  if (image) {
    let url;
    try {
      url = new URL(image);
    } catch {
      fail("Image must be a valid HTTPS URL");
    }
    if (url.protocol !== "https:" || url.username || url.password)
      fail("Image must be a valid HTTPS URL");
  }
  return {
    title: text(body.title, "Title", 120, true),
    description: text(body.description, "Description", 3000),
    price: Math.round(body.price * 100) / 100,
    currency: body.currency,
    location: text(body.location, "Location", 120),
    image,
  };
};

module.exports = { fail, text, escapeRegex, pagination, listingInput };
