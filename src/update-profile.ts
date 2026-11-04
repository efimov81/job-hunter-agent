
import { updateCandidateProfile } from "./db/profile.js";

const profile = updateCandidateProfile({
  employmentHistory: [
    {
      company: "Company",
      position: "Senior Full-Stack Developer",
      period: "April 2020 – May 2024",
      duration: "4 years 2 months",
      responsibilities: [
        "Development and maintenance of company products",
        "Communication with development team and clients",
      ],
      technologies: [
        "Angular 13+ (approximately 80% of work)",
        "Java / Spring (approximately 20% of work)",
      ],
      client: "European client",
      team: "International team",
      workingLanguage: "English",
    },
    {
      company: "EPAM Systems (Belarus)",
      position: "Backend Developer",
      period: "September 2018 – March 2020",
      duration: "1 year 7 months",
      responsibilities: [
        "Development of internal company video portal",
        "Implementation of new functionality",
        "Bug fixing and maintenance",
      ],
      technologies: ["PHP", "Symfony 2"],
    },
  ],

  totalExperience: {
    value: null,
    note: "More early experience exists, exact total duration not specified",
  },

  english: {
    level: "B2-C1",
    speaking: "B2-C1",
    writing: "B2-C1",
    details: "Experience communicating with European client and international team",
    confidence: "Self-assessed",
  },

  location: {
    city: "Irkutsk",
    country: "Russia",
    preferredFormat: ["Remote"],
  },

  salaryExpectations: {
    target: 200000,
    currency: "RUB",
    period: "month",
    strictMinimum: false,
    grossNet: "Flexible",
    evaluation:
      "Evaluate actual take-home pay, not just advertised salary. Consider responsibilities, benefits and growth potential.",
  },

  preferences: {
    employment: [
      "Full-time",
      "Remote",
      "Contract within an established team",
    ],
    freelance: "Possible in the future, not current priority",
    riskTolerance:
      "Prefers clear requirements and realistic technical responsibility. Does not want to sell unproven AI implementation expertise.",
  },

  profileCompleteness: {
    employmentHistory: "partially_provided",
    yearsOfExperience: "not_specified",
    englishLevel: "self_assessed_B2_C1",
    salaryExpectations: "provided_flexible",
    locationPreferences: "Irkutsk_Russia_remote",
  },
});

console.log("Profile updated:");
console.log(JSON.stringify(profile, null, 2));
