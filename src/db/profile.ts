
import db from "./database.js";

export const initialCandidateProfile = {
  professionalSummary:
    "Разработчик с большим практическим опытом. Основной исторический стек — PHP и SQL. Уверенный опыт Angular. Есть опыт проектирования баз данных, архитектуры проектов и руководства командами. Сейчас развивает специализацию в AI Engineering и AI Integration.",

  skills: [
    {
      name: "Angular",
      level: "confident",
      experience: "Angular 13+",
      details: "Уверенное владение",
      commercial: true,
    },
    {
      name: "PHP",
      level: "experienced",
      experience: "Многолетний опыт",
      details: "Основной исторический язык разработки",
      commercial: true,
    },
    {
      name: "MySQL",
      level: "experienced",
      experience: "Практический опыт",
      details: "Работа с реляционными БД",
      commercial: true,
    },
    {
      name: "PostgreSQL",
      level: "experienced",
      experience: "Практический опыт",
      details: "SQL, работа с реляционными БД",
      commercial: true,
    },
    {
      name: "SQL",
      level: "experienced",
      experience: "Практический опыт",
      details: "Проектирование и работа с базами данных",
      commercial: true,
    },
    {
      name: "Symfony",
      level: "legacy",
      experience: "Symfony 2",
      details: "Старый опыт, не является приоритетом",
      commercial: true,
    },
    {
      name: "Java / Spring",
      level: "junior",
      experience: "Начальный уровень",
      details: "Не готов самостоятельно проектировать архитектуру сложных систем",
      commercial: false,
    },
    {
      name: "React",
      level: "excluded",
      experience: "Был практический опыт",
      details: "Не рассматривать вакансии с React как основным требованием",
      commercial: false,
    },
    {
      name: "TypeScript",
      level: "experienced",
      experience: "Коммерческий опыт в разработке Angular 13+",
      details: "Приоритетный язык дальнейшего развития",
      commercial: true
    },
    {
      name: "Node.js",
      level: "learning",
      experience: "Практика в собственных проектах",
      details: "Коммерческого опыта нет",
      commercial: false
    },
    {
      name: "MCP",
      level: "learning",
      experience: "Практика в собственном проекте",
      details: "Разработка MCP-сервера и инструментов для Claude",
      commercial: false
    },
    {
      name: "Java / Spring",
      level: "junior",
      experience: "Около 20% рабочего времени в течение 4 лет",
      details: "Ограниченный коммерческий опыт. Нет самостоятельного проектирования сложных систем",
      commercial: true
    },
    {
      name: "AI / LLM / AI Agents",
      level: "learning",
      experience: "Изучение направления",
      details: "Интерес к интеграции LLM, агентам и автоматизации процессов",
      commercial: false,
    },
    {
      name: "Database Design",
      level: "experienced",
      experience: "Практический опыт",
      details: "Проектирование баз данных",
      commercial: true,
    },
    {
      name: "Software Architecture",
      level: "experienced",
      experience: "Практический опыт",
      details: "Проектирование архитектуры проектов",
      commercial: true,
    },
    {
      name: "Team Leadership",
      level: "experienced",
      experience: "Практический опыт",
      details: "Опыт руководства командами разработки",
      commercial: true,
    },
  ],

  careerDirections: {
    primary: [
      "AI Engineering",
      "AI Integration",
      "AI Automation",
      "Applied AI",
      "LLM Applications",
      "AI Agents",
      "MCP",
    ],
    secondary: [
      "Backend Development",
      "Technical Lead",
      "Software Architecture",
      "Automation Engineering",
    ],
    excluded: [
      "React-focused development",
      "Frontend positions primarily requiring React",
    ],
  },

  preferences: {
    employment: [
      "Full-time",
      "Remote",
      "Contract within an established team",
    ],
    freelance: "Possible in the future, but not the current priority",
    riskTolerance:
      "Prefers tasks with clear requirements and realistic technical responsibility. Does not want to sell unproven AI implementation expertise.",
  },

  experienceLimitations: [
    "No confirmed commercial experience in AI Engineering",
    "No confirmed commercial experience building production AI agents",
    "No commercial experience with Node.js",
    "No commercial experience with MCP"
  ],

  profileCompleteness: {
    employmentHistory: [{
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
    }],
    yearsOfExperience: "not_specified",
    englishLevel: {
      level: "B2-C1",
      speaking: "B2-C1",
      writing: "B2-C1",
      details: "Experience communicating with European client and international team",
      confidence: "Self-assessed",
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
    locationPreferences: {
      city: "Irkutsk",
      country: "Russia",
      preferredFormat: ["Remote"],
    },
  },
};

db.exec(`
  CREATE TABLE IF NOT EXISTS candidate_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    profile_json TEXT NOT NULL,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

db.prepare(`
  INSERT INTO candidate_profile (id, profile_json)
  VALUES (1, @profile)
  ON CONFLICT(id) DO UPDATE SET
    profile_json = excluded.profile_json,
    updated_at = CURRENT_TIMESTAMP
`).run({
  profile: JSON.stringify(initialCandidateProfile, null, 2),
});

export function getCandidateProfile() {
  const row = db.prepare(`
    SELECT profile_json, updated_at
    FROM candidate_profile
    WHERE id = 1
  `).get() as {
    profile_json: string;
    updated_at: string;
  } | undefined;

  if (!row) {
    throw new Error("Candidate profile not found");
  }

  return {
    ...JSON.parse(row.profile_json),
    updatedAt: row.updated_at,
  };
}

export function updateCandidateProfile(
  updates: Record<string, unknown>,
) {
  const current = getCandidateProfile();

  const { updatedAt, ...profile } = current;

  const updated = {
    ...profile,
    ...updates,
  };

  db.prepare(`
    UPDATE candidate_profile
    SET profile_json = @profile,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
  `).run({
    profile: JSON.stringify(updated, null, 2),
  });

  return getCandidateProfile();
}
