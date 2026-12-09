import base from "../../shared/base/prettier.ts";

export default {
    ...base,
    plugins: ["prettier-plugin-tailwindcss"],
    tailwindStylesheet: "./src/app/styles.css",
};
