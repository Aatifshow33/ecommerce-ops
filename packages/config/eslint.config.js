/** @type {import("eslint").Linter.Config[]} */
const config = [
  {
    rules: {
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "no-unused-vars": "off", // handled by TypeScript
    },
  },
];

module.exports = config;
