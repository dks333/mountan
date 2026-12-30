import { LocalPreview } from "../parts/local-preview.js";
import { Feature } from "../parts/feature.js";

export function Preview() {
  return (
    <Feature
      id="preview"
      title={["See every state", "before anyone else does"]}
      lead="Preview on your own machine."
      text="Run mountan dev in your project. Each app is one file, and the preview updates when you save it."
      stage={<LocalPreview />}
      columns={[
        {
          title: "See it in each AI tool",
          text: "Switch between the tools that will show your app, in light or dark, before a customer does.",
        },
        {
          title: "Open the states that go wrong",
          text: "Loading, no data and a tool that fails.",
        },
        {
          title: "Problems are found and named for you",
          text: "It finds text that is cut off, colors with too little contrast and controls without a name. The list updates each time you save a file.",
        },
      ]}
    />
  );
}
