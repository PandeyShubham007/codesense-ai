interface Props {
  fileTree: string[];
}

export function FileExplorer({ fileTree }: Props) {
  if (fileTree.length === 0) return null;

  return (
    <div>
      <p className="section-label">Indexed files ({fileTree.length})</p>
      <div className="file-tree">
        {fileTree.map((f) => (
          <div key={f} title={f}>{f}</div>
        ))}
      </div>
    </div>
  );
}
