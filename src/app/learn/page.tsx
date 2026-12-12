const TOPICS = [
  {
    title: "Getting Started",
    desc: "Learn the basics of the Design Playground and how to create your first vector design.",
  },
  {
    title: "Typography Fundamentals",
    desc: "Understanding typefaces, letter spacing, line height, and how parametric controls affect your text.",
  },
  {
    title: "Shape & Grid Theory",
    desc: "How geometric shapes, grids, and tessellations form the foundation of pattern design.",
  },
  {
    title: "Colour Theory",
    desc: "Colour harmonies, palette generation, and how to pick colours that work together.",
  },
  {
    title: "Vector Basics",
    desc: "Paths, nodes, transforms — the building blocks of scalable vector graphics.",
  },
  {
    title: "Export & Production",
    desc: "Best practices for exporting SVG and PNG files for print and digital use.",
  },
];

export default function LearnPage() {
  return (
    <div className="text-text-primary">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-bold mb-2">Learn</h1>
        <p className="text-text-secondary mb-10">
          Tutorials and guides to help you get the most out of the Design
          Playground.
        </p>

        <div className="space-y-4">
          {TOPICS.map((topic) => (
            <div
              key={topic.title}
              className="rounded-xl border border-surface-border p-6 hover:border-accent/30 transition-colors"
            >
              <h3 className="text-lg font-semibold mb-1">{topic.title}</h3>
              <p className="text-sm text-text-secondary">{topic.desc}</p>
              <span className="inline-block mt-3 text-xs text-accent">
                Coming soon
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
