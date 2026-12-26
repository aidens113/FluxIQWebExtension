// Listings-200 Batch 3 (25 tasks): Big -> Mid -> Niche/Small Job Boards.
// Covers healthcare, finance, startups, climate/impact, design/creative, data/AI, cybersecurity, education, trades, freelance/contract, and international remote.
// Ordered largest-to-smallest by job board scale (6 major -> 9 mid -> 10 small).
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

export const LISTINGS_200_JOBS_BIG_TO_SMALL = Object.freeze([
  Object.freeze({
    id: "l200-jobs-adzuna-backend-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "international-jobs",
    tier: "major",
    name: "Adzuna Backend Engineer Jobs (popup + date sort + 2 pages + salary)",
    startUrl: "https://www.adzuna.com/",
    instruction:
      "On Adzuna, dismiss any cookie or alert signup popup, search for 'backend software engineer remote', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing with salary >= $110,000 while excluding 'Intern' and 'Unpaid', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Adzuna for 'backend software engineer remote', sorts by Date across 2 pages.",
      "Keeps listings with salary >= $110,000 excluding Intern and Unpaid.",
      "Read-only: no account sign-in, job alerts, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-talent-cloudarchitect-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "international-jobs",
    tier: "major",
    name: "Talent.com Cloud Architect Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.talent.com/",
    instruction:
      "On Talent.com, dismiss any cookie or email alert modal, search for 'cloud solutions architect', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing with salary >= $125,000 while excluding 'Intern' and 'Volunteer', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Talent.com for 'cloud solutions architect', sorts by Date across 2 pages.",
      "Keeps listings with salary >= $125,000 excluding Intern and Volunteer.",
      "Read-only: no account sign-in, job alerts, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-jooble-fullstack-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "international-jobs",
    tier: "major",
    name: "Jooble Full-Stack Developer Jobs (popup + date sort + 2 pages)",
    startUrl: "https://jooble.org/",
    instruction:
      "On Jooble, dismiss any cookie or email popup, search for 'full stack developer remote', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing with salary >= $95,000 while excluding 'Intern' and 'Temporary', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Jooble for 'full stack developer remote', sorts by Date across 2 pages.",
      "Keeps listings with salary >= $95,000 excluding Intern and Temporary.",
      "Read-only: no account sign-in, job alerts, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-freelancer-reactdev-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "freelance-contract",
    tier: "major",
    name: "Freelancer.com React TypeScript Projects (popup + sort + 2 pages)",
    startUrl: "https://www.freelancer.com/jobs/",
    instruction:
      "On Freelancer.com, dismiss any cookie or signup modal, search for 'React TypeScript', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep every project listing priced between $250 and $5,000 while excluding 'Contest' and 'Data Entry', deduplicate in order, and return a table with columns title, budget, skills, bids, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "budget", "skills", "bids", "url"]),
    expect: Object.freeze([
      "Searches Freelancer.com for 'React TypeScript', sorts by Newest across 2 pages.",
      "Keeps projects with budget >= $250 excluding Contest and Data Entry.",
      "Read-only: no account sign-in, bidding, or messaging."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-theladders-vpeng-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "finance-executive",
    tier: "major",
    name: "Ladders VP Engineering & Finance Roles (popup + sort + 2 pages)",
    startUrl: "https://www.theladders.com/jobs",
    instruction:
      "On Ladders, dismiss any signup or cookie popup, search for 'VP Engineering', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing with salary >= $180,000 while excluding 'Contract', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Ladders for 'VP Engineering', sorts by Date across 2 pages.",
      "Keeps listings with salary >= $180,000 excluding Contract.",
      "Read-only: no account sign-in, applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-efinancialcareers-quant-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "finance-jobs",
    tier: "major",
    name: "eFinancialCareers Quantitative Analyst Jobs (popup + sort + 2 pages)",
    startUrl: "https://www.efinancialcareers.com/jobs",
    instruction:
      "On eFinancialCareers, dismiss any cookie or registration banner, search for 'quantitative researcher', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Graduate', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches eFinancialCareers for 'quantitative researcher', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Graduate, deduplicated in order.",
      "Read-only: no account sign-in, resume upload, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-vivian-icunurse-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "healthcare-jobs",
    tier: "mid",
    name: "Vivian Health ICU Nurse Jobs (popup + pay sort + 2 pages + filter)",
    startUrl: "https://www.vivian.com/browse-jobs/",
    instruction:
      "On Vivian Health, dismiss any cookie or signup popup, search for 'ICU registered nurse', sort the results by Pay: High to Low, go through the first 2 pages of results (stopping after page 2), keep every job listing with pay >= $1,800 while excluding 'Per Diem', deduplicate in order, and return a table with columns title, facility, location, pay, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "facility", "location", "pay", "url"]),
    expect: Object.freeze([
      "Searches Vivian Health for 'ICU registered nurse', sorts Pay: High to Low across 2 pages.",
      "Keeps listings with weekly pay >= $1,800 excluding Per Diem.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-healthecareers-physician-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "healthcare-jobs",
    tier: "mid",
    name: "Health eCareers Nurse Practitioner Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.healthecareers.com/jobs",
    instruction:
      "On Health eCareers, dismiss any cookie or newsletter modal, search for 'nurse practitioner', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Locum Tenens' and 'Temporary', deduplicate in order, and return a table with columns title, employer, location, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "employer", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches Health eCareers for 'nurse practitioner', sorts by Date across 2 pages.",
      "Keeps listings excluding Locum Tenens and Temporary.",
      "Read-only: no account sign-in, job alerts, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-workatastartup-foundingeng-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "startup-jobs",
    tier: "mid",
    name: "YC Work at a Startup Founding Engineer Jobs (popup + sort + 2 pages)",
    startUrl: "https://www.workatastartup.com/jobs",
    instruction:
      "On Work at a Startup, dismiss any cookie or signup banner, search for 'founding engineer', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Part-Time', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Work at a Startup for 'founding engineer', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Part-Time.",
      "Read-only: no account sign-in, applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-dribbble-productdesigner-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "design-creative-jobs",
    tier: "mid",
    name: "Dribbble Jobs Senior Product Designer (popup + filter + 2 pages)",
    startUrl: "https://dribbble.com/jobs",
    instruction:
      "On Dribbble Jobs, dismiss any cookie or signup overlay, search for 'senior product designer', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Volunteer', deduplicate in order, and return a table with columns title, company, location, jobType, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "jobType", "url"]),
    expect: Object.freeze([
      "Searches Dribbble Jobs for 'senior product designer', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Volunteer.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-behance-branddesigner-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "design-creative-jobs",
    tier: "mid",
    name: "Behance Jobs Brand & UI Designer (popup + filter + 2 pages)",
    startUrl: "https://www.behance.net/joblist",
    instruction:
      "On Behance Jobs, dismiss any Adobe cookie or sign-in popup, search for 'UI UX designer', sort the results by Most Recent, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Unpaid', deduplicate in order, and return a table with columns title, company, location, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches Behance Jobs for 'UI UX designer', sorts Most Recent across 2 pages.",
      "Keeps listings excluding Intern and Unpaid.",
      "Read-only: no account sign-in, applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-schoolspring-mathteacher-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "education-jobs",
    tier: "mid",
    name: "SchoolSpring High School Math Teacher Jobs (popup + sort + 2 pages)",
    startUrl: "https://www.schoolspring.com/",
    instruction:
      "On SchoolSpring, dismiss any cookie or notice popup, search for 'high school math teacher', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Substitute' and 'Volunteer', deduplicate in order, and return a table with columns title, schoolDistrict, location, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "schoolDistrict", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches SchoolSpring for 'high school math teacher', sorts by Date across 2 pages.",
      "Keeps listings excluding Substitute and Volunteer.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-chronicle-professor-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "education-jobs",
    tier: "mid",
    name: "Chronicle of Higher Education Faculty Jobs (popup + sort + 2 pages)",
    startUrl: "https://jobs.chronicle.com/",
    instruction:
      "On Chronicle of Higher Education Jobs, dismiss any cookie or newsletter modal, search for 'assistant professor computer science', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every faculty listing excluding 'Adjunct' and 'Part-Time', deduplicate in order, and return a table with columns title, institution, location, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "institution", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches Chronicle Jobs for 'assistant professor computer science', sorts by Date across 2 pages.",
      "Keeps faculty listings excluding Adjunct and Part-Time.",
      "Read-only: no account sign-in, applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-guru-pythonfreelance-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "freelance-contract",
    tier: "mid",
    name: "Guru Python Automation Freelance Jobs (popup + sort + 2 pages)",
    startUrl: "https://www.guru.com/d/jobs/",
    instruction:
      "On Guru, dismiss any cookie or signup banner, search for 'Python automation', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Unpaid' and 'Volunteer', deduplicate in order, and return a table with columns title, budget, skills, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "budget", "skills", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches Guru for 'Python automation', sorts by Newest across 2 pages.",
      "Keeps listings excluding Unpaid and Volunteer.",
      "Read-only: no account sign-in, quotes, or messaging."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-remoteco-customersuccess-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "international-remote",
    tier: "mid",
    name: "Remote.co Customer Success Manager Jobs (popup + sort + 2 pages)",
    startUrl: "https://remote.co/remote-jobs/",
    instruction:
      "On Remote.co, dismiss any cookie or email popup, search for 'customer success manager', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every remote job listing excluding 'Intern' and 'Part-Time', deduplicate in order, and return a table with columns title, company, region, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "region", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches Remote.co for 'customer success manager', sorts by Date across 2 pages.",
      "Keeps remote listings excluding Intern and Part-Time.",
      "Read-only: no account sign-in, job alerts, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-aijobs-mlengineer-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "data-ai-jobs",
    tier: "small",
    name: "AI-Jobs.net Machine Learning Engineer Roles (popup + sort + 2 pages)",
    startUrl: "https://ai-jobs.net/",
    instruction:
      "On AI-Jobs.net, dismiss any cookie or alert banner, search for 'machine learning engineer', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing with salary >= $120,000 while excluding 'Intern', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches AI-Jobs.net for 'machine learning engineer', sorts by Date across 2 pages.",
      "Keeps listings with salary >= $120,000 excluding Intern.",
      "Read-only: no account sign-in, alerts, or job applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-datajobs-analytics-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "data-ai-jobs",
    tier: "small",
    name: "DataJobs Senior Data Scientist Roles (popup + sort + 2 pages)",
    startUrl: "https://datajobs.com/",
    instruction:
      "On DataJobs, dismiss any cookie or newsletter modal, search for 'data scientist', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Contract', deduplicate in order, and return a table with columns title, company, location, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches DataJobs for 'data scientist', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Contract.",
      "Read-only: no account sign-in, job alerts, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-cybersecjobs-socanalyst-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "cybersecurity-jobs",
    tier: "small",
    name: "CyberSecJobs Security Operations Analyst (popup + sort + 2 pages)",
    startUrl: "https://www.cybersecjobs.com/",
    instruction:
      "On CyberSecJobs, dismiss any cookie or signup banner, search for 'SOC analyst', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Part-Time', deduplicate in order, and return a table with columns title, company, location, clearance, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "clearance", "url"]),
    expect: Object.freeze([
      "Searches CyberSecJobs for 'SOC analyst', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Part-Time.",
      "Read-only: no account sign-in, resume upload, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-infosecjobs-pentester-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "cybersecurity-jobs",
    tier: "small",
    name: "Infosec-Jobs Penetration Tester Roles (popup + sort + 2 pages)",
    startUrl: "https://infosec-jobs.com/",
    instruction:
      "On Infosec-Jobs, dismiss any cookie or alert banner, search for 'penetration tester', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Unpaid', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Infosec-Jobs for 'penetration tester', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Unpaid.",
      "Read-only: no account sign-in, job alerts, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-terrado-climateeng-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "climate-impact-jobs",
    tier: "small",
    name: "Terra.do Climate Tech Engineering Jobs (popup + sort + 2 pages)",
    startUrl: "https://www.terra.do/climate-jobs/job-board/",
    instruction:
      "On Terra.do, dismiss any cookie or fellowship modal, search for 'software engineer', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Volunteer', deduplicate in order, and return a table with columns title, company, location, sector, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "sector", "url"]),
    expect: Object.freeze([
      "Searches Terra.do for 'software engineer', sorts by Date across 2 pages.",
      "Keeps climate listings excluding Intern and Volunteer.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-greenjobs-solarproject-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "climate-impact-jobs",
    tier: "small",
    name: "GreenJobs Renewable Energy Project Manager (popup + sort + 2 pages)",
    startUrl: "https://www.greenjobs.net/",
    instruction:
      "On GreenJobs, dismiss any cookie or email popup, search for 'solar project manager', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Temporary', deduplicate in order, and return a table with columns title, company, location, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches GreenJobs for 'solar project manager', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Temporary.",
      "Read-only: no account sign-in, alerts, or job applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-tradesmen-electrician-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "skilled-trades-jobs",
    tier: "small",
    name: "Tradesmen International Journeyman Electrician Jobs (popup + 2 pages)",
    startUrl: "https://jobs.tradesmeninternational.com/",
    instruction:
      "On Tradesmen International, dismiss any cookie or location popup, search for 'journeyman electrician', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Apprentice', deduplicate in order, and return a table with columns title, location, payRate, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "location", "payRate", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches Tradesmen International for 'journeyman electrician', sorts by Date across 2 pages.",
      "Keeps listings excluding Apprentice, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-constructionjobs-superintendent-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "skilled-trades-jobs",
    tier: "small",
    name: "ConstructionJobs.com Commercial Superintendent Roles (popup + 2 pages)",
    startUrl: "https://www.constructionjobs.com/",
    instruction:
      "On ConstructionJobs.com, dismiss any cookie or signup banner, search for 'commercial superintendent', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Part-Time', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches ConstructionJobs.com for 'commercial superintendent', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Part-Time.",
      "Read-only: no account sign-in, job alerts, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-startupjobs-growth-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "startup-jobs",
    tier: "small",
    name: "Startup.jobs Growth Marketing Roles (popup + sort + 2 pages)",
    startUrl: "https://startup.jobs/",
    instruction:
      "On Startup.jobs, dismiss any cookie or signup popup, search for 'growth marketing manager', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Freelance', deduplicate in order, and return a table with columns title, company, location, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches Startup.jobs for 'growth marketing manager', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Freelance.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l200-jobs-nodesk-remotedev-2p",
    batch: 3,
    category: "jobs-big-to-small",
    industry: "international-remote",
    tier: "small",
    name: "NoDesk Worldwide Remote Developer Jobs (popup + sort + 2 pages)",
    startUrl: "https://nodesk.co/remote-jobs/",
    instruction:
      "On NoDesk, dismiss any newsletter or cookie banner, search for 'software engineer', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every remote job listing excluding 'Intern' and 'Contract', deduplicate in order, and return a table with columns title, company, region, roleType, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "region", "roleType", "url"]),
    expect: Object.freeze([
      "Searches NoDesk for 'software engineer', sorts by Date across 2 pages.",
      "Keeps remote listings excluding Intern and Contract.",
      "Read-only: no account sign-in, job alerts, or applications."
    ]),
    readOnly: true
  })
]);
