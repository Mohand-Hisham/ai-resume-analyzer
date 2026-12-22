import { toCvData } from "~/lib/cv";
export const sampleCv = toCvData({
  contact: { fullName: "Lina Haddad", headline: "Frontend Developer", email: "lina@example.com", phone: "+20 100 555 0142", location: "Cairo, Egypt", linkedin: "linkedin.com/in/lina-example" },
  summary: "Frontend developer with 5 years of experience building React products.",
  experience: [
    { id: "e1", title: "Frontend Developer", company: "Northwind", location: "Cairo", start: "Jan 2021", end: "Present", bullets: ["Built a React design system used by 6 teams", "Reduced page load time by 38%", "Worked on unit tests – and résumé tools"] },
    { id: "e2", title: "Junior Developer", company: "Contoso", start: "2019", end: "2020", bullets: ["Maintained JavaScript widgets for 40 clients"] },
  ],
  education: [{ degree: "BSc Computer Science", school: "Cairo University", start: "2015", end: "2019" }],
  skills: [{ category: "Frontend", items: ["React", "JavaScript", "CSS"] }],
  languages: [{ name: "Arabic", level: "Native" }],
});
