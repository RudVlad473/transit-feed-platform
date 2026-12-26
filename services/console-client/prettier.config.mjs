import base from "@transit-feed/config/prettier";

export default {
    ...base,
    plugins: ["prettier-plugin-tailwindcss"],
    tailwindStylesheet: "./src/app/styles.css",
    tailwindFunctions: ["clsx", "cva", "resolveClasses"],
};
