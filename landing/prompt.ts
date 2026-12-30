import prompt from "../PROMPT.md?raw";

export const agentPrompt = `Run \`npm install -D mountan\` in this project first. The \`guide\` files named below are then in \`node_modules/mountan/guide\`. If our server will import \`mountan/server\` while it runs, move the package to \`dependencies\` with \`npm install --save-prod mountan\`, unless our build bundles it.

${prompt.trim()}
`;
