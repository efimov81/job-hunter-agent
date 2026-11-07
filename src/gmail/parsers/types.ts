export type EmailType =
  | "UNKNOWN"
  | "EMPLOYER_MESSAGE"
  | "REJECTION"
  | "INTERVIEW"
  | "OTHER";

export type ParsedEmail = {
  emailType: EmailType;
  vacancySource: "HH" | null;
  vacancySourceId: string | null;
  vacancyUrl: string | null;
  text: string;
};

export type EmailParser = {
  source: "HH";
  matchesSender(sender: string): boolean;
  parse(subject: string, html: string): ParsedEmail;
};
