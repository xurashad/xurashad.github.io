export interface StudioSnippetDef {
  id: string;
  label: string;
  detail: string;
  snippet: string;
  cursorOffset?: number;
}

export const STUDIO_SNIPPETS: StudioSnippetDef[] = [
  {
    id: "snip-figure",
    label: "Figure Block",
    detail: "figure + includegraphics + caption + label",
    snippet:
      "\n\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=0.72\\textwidth]{figures/example.png}\n  \\caption{Caption describing the figure.}\n  \\label{fig:example}\n\\end{figure}\n",
  },
  {
    id: "snip-tikz",
    label: "TikZ Diagram",
    detail: "tikzpicture coordinate axes + smooth curve",
    snippet:
      "\n\\begin{figure}[htbp]\n  \\centering\n  \\begin{tikzpicture}[scale=1.0]\n    \\draw[->] (-2.2,0) -- (2.4,0) node[right] {$x$};\n    \\draw[->] (0,-1.5) -- (0,2.0) node[above] {$y$};\n    \\draw[cyan, very thick] (-1.8,0.6) .. controls (-0.4,-0.8) and (0.6,1.4) .. (2.0,0.4);\n  \\end{tikzpicture}\n  \\caption{Vector diagram rendered with TikZ.}\n  \\label{fig:tikz}\n\\end{figure}\n",
  },
  {
    id: "snip-subfigures",
    label: "Side-by-Side Subfigures",
    detail: "Two minipage figures in one float",
    snippet:
      "\n\\begin{figure}[htbp]\n  \\centering\n  \\begin{minipage}{0.48\\textwidth}\n    \\centering\n    \\includegraphics[width=\\linewidth]{figures/left.png}\n    \\caption{Left panel.}\n    \\label{fig:left}\n  \\end{minipage}\\hfill\n  \\begin{minipage}{0.48\\textwidth}\n    \\centering\n    \\includegraphics[width=\\linewidth]{figures/right.png}\n    \\caption{Right panel.}\n    \\label{fig:right}\n  \\end{minipage}\n\\end{figure}\n",
  },
  {
    id: "snip-theorem",
    label: "Theorem & Proof",
    detail: "amsthm theorem + proof environment",
    snippet:
      "\n\\begin{theorem}[Main Result]\\label{thm:main}\nLet $\\mathcal{M}$ be a smooth manifold. Then the claim holds.\n\\end{theorem}\n\\begin{proof}\nDirect computation completes the argument.\n\\end{proof}\n",
  },
  {
    id: "snip-listing",
    label: "Code Listing",
    detail: "lstlisting Python code block",
    snippet:
      "\n\\begin{lstlisting}[language=Python, caption={Example routine}]\ndef compute(x: float) -> float:\n    return x * x + 1.0\n\\end{lstlisting}\n",
  },
  {
    id: "snip-algorithm",
    label: "Algorithm Pseudocode",
    detail: "algorithm + algorithmic float",
    snippet:
      "\n\\begin{algorithm}[htbp]\n  \\caption{Iterative Solver}\\label{alg:solver}\n  \\begin{algorithmic}[1]\n    \\State Initialize $x_0 \\gets 0$\n    \\For{$k = 1$ to $N$}\n      \\State $x_k \\gets x_{k-1} - \\eta \\nabla f(x_{k-1})$\n    \\EndFor\n    \\State \\Return $x_N$\n  \\end{algorithmic}\n\\end{algorithm}\n",
  },
  {
    id: "snip-callout",
    label: "Callout Box",
    detail: "tcolorbox highlighted note",
    snippet:
      "\n\\begin{tcolorbox}[title=Key Observation]\nSummarize the essential takeaway or lemma here.\n\\end{tcolorbox}\n",
  },
];
