import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";
import ts from "typescript-eslint";

const declarations = [
  "function",
  "class",
  "type",
  "interface",
  "enum",
  {
    selector:
      ":matches(VariableDeclaration, ExportNamedDeclaration):has(VariableDeclarator > :matches(ArrowFunctionExpression, FunctionExpression).init)",
  },
  {
    selector:
      "ExportNamedDeclaration[declaration.type=/^(FunctionDeclaration|ClassDeclaration|TSTypeAliasDeclaration|TSInterfaceDeclaration)$/]",
  },
  { selector: "ExportDefaultDeclaration" },
  {
    selector:
      "ExpressionStatement:matches([expression.callee.name='test'],[expression.argument.callee.name='test'])",
  },
  {
    selector:
      "ExpressionStatement[expression.callee.name=/^use(Effect|LayoutEffect)$/]",
  },
];

const off = (...rules) =>
  Object.fromEntries(
    rules.map((rule) => [`@typescript-eslint/${rule}`, "off"]),
  );

export default ts.config(
  {
    ignores: ["**/dist/**", "dist-landing/**", "**/node_modules/**"],
  },
  js.configs.recommended,
  { rules: { "no-empty": ["error", { allowEmptyCatch: true }] } },
  {
    files: ["**/*.{ts,tsx}"],
    extends: ts.configs.strictTypeChecked,
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true },
      ],
      ...off(
        "no-confusing-void-expression",
        "no-explicit-any",
        "no-non-null-assertion",
        "no-unnecessary-condition",
        "require-await",
      ),
    },
  },
  {
    plugins: { "@stylistic": stylistic },
    rules: {
      "@stylistic/padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "import", next: "*" },
        { blankLine: "any", prev: "import", next: "import" },
        { blankLine: "always", prev: "*", next: declarations },
        { blankLine: "always", prev: declarations, next: "*" },
      ],
      "@stylistic/lines-between-class-members": [
        "error",
        {
          enforce: [
            { blankLine: "always", prev: "*", next: "method" },
            { blankLine: "always", prev: "method", next: "*" },
          ],
        },
      ],
    },
  },
  {
    files: ["src/apps/css.ts"],
    rules: off(
      "no-unsafe-argument",
      "no-unsafe-assignment",
      "no-unsafe-call",
      "no-unsafe-member-access",
      "no-unsafe-return",
    ),
  },
  {
    files: ["src/preview/ui/json-field.tsx"],
    rules: off("no-deprecated"),
  },
  {
    files: ["**/*.mjs"],
    rules: { "no-undef": "off" },
  },
);
