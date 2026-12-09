import base from "../../code-style/typescript/prettier-base.mjs";

export default {
    ...base,
    plugins: ["prettier-plugin-tailwindcss"],
    tailwindStylesheet: "./src/app/styles.css",
};
