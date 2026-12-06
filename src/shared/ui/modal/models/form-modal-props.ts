export interface DefaultFormModalProps {
  id: number;
  fullScreen?: boolean;
  scrollContent?: boolean;
  maxWidth?: `${number}px`;
  title?: string;
  description?: string;
  className?: string;
  fields?: React.ReactNode;
  buttons?: React.ReactNode;
}
