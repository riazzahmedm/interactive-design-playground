export default function AboutPage() {
  return (
    <div className="text-text-primary">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-bold mb-4">About</h1>
        <p className="text-text-secondary leading-relaxed mb-6">
          Interactive Design Playground is a browser-based procedural vector
          design platform. Every visual element is generated from parametric
          rules — no generative AI is involved. You control the parameters,
          and the engines produce pure, editable vector output.
        </p>
        <div className="rounded-xl border border-surface-border p-6 space-y-3">
          <h3 className="font-semibold text-lg">Product Rules</h3>
          <ul className="space-y-2 text-sm text-text-secondary list-disc pl-5">
            <li>No AI generation — all output is procedurally generated from explicit parameters.</li>
            <li>Output is always pure, editable vector (SVG paths, shapes, text).</li>
            <li>The original imported logo or image is never overwritten.</li>
            <li>Raster images are never presented as editable vector.</li>
            <li>Export formats: SVG and PNG.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
