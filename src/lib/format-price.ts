export const formatPrice = (price: number) => `₹${Math.round(price).toLocaleString("en-IN")}`;
