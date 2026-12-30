import React from "react";
import { useSearchParams } from "react-router-dom";
import { getCompilerSrc } from "../../../utils/compilerMode";
import "./CompilerPage.css";

const CompilerPage = () => {
  const [searchParams] = useSearchParams();
  const mode = searchParams.get("mode") || "python";
  const src = getCompilerSrc(mode);

  return (
    <div className="compiler-page">
      <h1 className="visually-hidden">Compiler</h1>
      <iframe
        src={src}
        title="Code Compiler"
        className="compiler-iframe"
        allow="clipboard-read; clipboard-write"
      />
    </div>
  );
};

export default CompilerPage;
