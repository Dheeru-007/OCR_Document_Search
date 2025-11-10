// client/.eslintrc.js
module.exports = {
  env: {
    browser: true,
    es2021: true,
    node: true,
    jest: true,
  },
  extends: ["eslint:recommended", "plugin:react/recommended"],
  parserOptions: {
    ecmaVersion: "latest",
    sourceType: "module", // 👈 This tells ESLint you're using ES Modules
  },
  settings: {
    react: {
      version: "detect",
    },
  },
  rules: {
    // Optional: Add rules to ignore certain warnings
  },
};
