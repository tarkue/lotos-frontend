export interface Runtime {
  language: string;
  version: string;
  profile: string;
}

export interface CodeExample {
  stdin: string;
  stdout: string;
}

export interface PublicCodeHomework {
  runtime: Runtime;
  starter: string;
  public: CodeExample[];
}

export interface CodeHomework extends PublicCodeHomework {
  hidden: CodeExample[];
}

export interface CodeResult {
  hidden: boolean;
  status:
    | "passed"
    | "wrong_answer"
    | "compile_error"
    | "runtime_error"
    | "timeout"
    | "output_limit";
  stdout?: string | null;
  diagnostic?: string | null;
}
