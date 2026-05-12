import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17211d",
        moss: "#245643",
        fern: "#3c7a57",
        mint: "#dff2e7",
        paper: "#f8f5ef",
        linen: "#eee7d9",
        coral: "#c95b49",
        gold: "#d7a94c"
      },
      boxShadow: {
        soft: "0 18px 55px rgba(23, 33, 29, 0.12)"
      }
    }
  },
  plugins: []
};

export default config;
