// Listings-100 Batch 3 (25 tasks): Biggest Job Boards -> Remote, Tech & Niche Job Boards.
// Ordered largest-to-smallest by job board scale (8 major -> 9 mid -> 8 small).
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

export const LISTINGS_100_JOB_BOARDS = Object.freeze([
  Object.freeze({
    id: "l100-jobs-indeed-swe-2p",
    batch: 3,
    category: "job-boards",
    industry: "general-job-board",
    tier: "major",
    name: "Indeed Senior Software Engineer Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.indeed.com/",
    instruction:
      "On Indeed, dismiss any cookie or sign-in popup, search for 'senior software engineer remote', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing with salary >= $120,000 while excluding 'Intern' and 'Contract', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Indeed for 'senior software engineer remote', sorts by Date across 2 pages.",
      "Keeps listings with salary >= $120,000 excluding Intern and Contract.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-linkedin-dataengineer-2p",
    batch: 3,
    category: "job-boards",
    industry: "professional-network-jobs",
    tier: "major",
    name: "LinkedIn Jobs Data Engineer Roles (popup + date sort + 2 pages)",
    startUrl: "https://www.linkedin.com/jobs/",
    instruction:
      "On LinkedIn Jobs, dismiss any sign-in or cookie modal, search for 'data engineer United States', sort the results by Most Recent, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Unpaid', deduplicate in order, and return a table with columns title, company, location, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches LinkedIn Jobs for 'data engineer United States', sorts by Most Recent across 2 pages.",
      "Keeps listings excluding Intern and Unpaid, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-glassdoor-productmanager-2p",
    batch: 3,
    category: "job-boards",
    industry: "general-job-board",
    tier: "major",
    name: "Glassdoor Product Manager Jobs (popup + rating/salary filter + 2 pages)",
    startUrl: "https://www.glassdoor.com/Job/index.htm",
    instruction:
      "On Glassdoor, dismiss any sign-in or cookie overlay, search for 'product manager remote', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing with company rating >= 3.8 while excluding 'Intern', deduplicate in order, and return a table with columns title, company, location, salary, rating, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "rating", "url"]),
    expect: Object.freeze([
      "Searches Glassdoor for 'product manager remote', sorts by Date across 2 pages.",
      "Keeps listings with company rating >= 3.8 excluding Intern.",
      "Read-only: no account sign-in, reviews, or job applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-ziprecruiter-devops-2p",
    batch: 3,
    category: "job-boards",
    industry: "general-job-board",
    tier: "major",
    name: "ZipRecruiter DevOps Engineer Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.ziprecruiter.com/",
    instruction:
      "On ZipRecruiter, dismiss any signup or cookie popup, search for 'DevOps engineer remote', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing with salary >= $100,000 while excluding 'Contract', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches ZipRecruiter for 'DevOps engineer remote', sorts by Date across 2 pages.",
      "Keeps listings with salary >= $100,000 excluding Contract.",
      "Read-only: no account sign-in, quick apply, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-monster-cybersecurity-2p",
    batch: 3,
    category: "job-boards",
    industry: "general-job-board",
    tier: "major",
    name: "Monster Cybersecurity Analyst Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.monster.com/",
    instruction:
      "On Monster, dismiss any cookie or email popup, search for 'cybersecurity analyst', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Part-Time', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Monster for 'cybersecurity analyst', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Part-Time, deduplicated in order.",
      "Read-only: no account sign-in, resume upload, or job applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-simplyhired-frontend-2p",
    batch: 3,
    category: "job-boards",
    industry: "job-aggregator",
    tier: "major",
    name: "SimplyHired Frontend Developer Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.simplyhired.com/",
    instruction:
      "On SimplyHired, dismiss any cookie or alert banner, search for 'frontend developer React', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing with salary >= $90,000 while excluding 'Intern', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches SimplyHired for 'frontend developer React', sorts by Date across 2 pages.",
      "Keeps listings with salary >= $90,000 excluding Intern.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-careerbuilder-analyst-2p",
    batch: 3,
    category: "job-boards",
    industry: "general-job-board",
    tier: "major",
    name: "CareerBuilder Financial Analyst Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.careerbuilder.com/",
    instruction:
      "On CareerBuilder, dismiss any cookie or signup popup, search for 'financial analyst', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Temporary', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches CareerBuilder for 'financial analyst', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Temporary, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-dice-cloudarchitect-2p",
    batch: 3,
    category: "job-boards",
    industry: "tech-job-board",
    tier: "major",
    name: "Dice Cloud Architect Tech Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.dice.com/",
    instruction:
      "On Dice, dismiss any cookie or registration popup, search for 'cloud architect AWS', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'C2C' and 'Intern', deduplicate in order, and return a table with columns title, company, location, employmentType, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "employmentType", "url"]),
    expect: Object.freeze([
      "Searches Dice for 'cloud architect AWS', sorts by Date across 2 pages.",
      "Keeps tech job listings excluding C2C and Intern.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-wellfound-startup-2p",
    batch: 3,
    category: "job-boards",
    industry: "startup-jobs",
    tier: "mid",
    name: "Wellfound Startup Full-Stack Engineer Jobs (popup + filter + 2 pages)",
    startUrl: "https://wellfound.com/jobs",
    instruction:
      "On Wellfound, dismiss any sign-in or cookie modal, search for 'full stack engineer', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep every job listing with salary >= $110,000 while excluding 'Intern', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_numeric_filter", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Wellfound for 'full stack engineer', sorts by Newest across 2 pages.",
      "Keeps listings with salary >= $110,000 excluding Intern.",
      "Read-only: no account sign-in, applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-builtin-ml-2p",
    batch: 3,
    category: "job-boards",
    industry: "tech-job-board",
    tier: "mid",
    name: "Built In Machine Learning Jobs (popup + date sort + 2 pages)",
    startUrl: "https://builtin.com/jobs",
    instruction:
      "On Built In, dismiss any cookie or newsletter popup, search for 'machine learning engineer', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Contract', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Built In for 'machine learning engineer', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Contract, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-flexjobs-remote-2p",
    batch: 3,
    category: "job-boards",
    industry: "remote-job-board",
    tier: "mid",
    name: "FlexJobs Remote Project Manager Listings (popup + date sort + 2 pages)",
    startUrl: "https://www.flexjobs.com/",
    instruction:
      "On FlexJobs, dismiss any cookie or signup banner, search for 'project manager', sort the results by Most Recent, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Temporary', deduplicate in order, and return a table with columns title, location, schedule, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "location", "schedule", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches FlexJobs for 'project manager', sorts by Most Recent across 2 pages.",
      "Keeps listings excluding Temporary, deduplicated in order.",
      "Read-only: no account sign-in, subscription, or job applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-weworkremotely-backend-2p",
    batch: 3,
    category: "job-boards",
    industry: "remote-tech-jobs",
    tier: "mid",
    name: "We Work Remotely Backend Programming Jobs (popup + search + 2 pages)",
    startUrl: "https://weworkremotely.com/",
    instruction:
      "On We Work Remotely, dismiss any cookie or email banner, search for 'backend engineer', go through the first 2 pages of results (stopping after page 2), keep every remote job listing excluding 'Intern' and 'Contract', deduplicate in order, and return a table with columns title, company, region, category, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "region", "category", "url"]),
    expect: Object.freeze([
      "Searches We Work Remotely for 'backend engineer' across 2 pages.",
      "Keeps listings excluding Intern and Contract, deduplicated in order.",
      "Read-only: no account sign-in, posting, or job applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-idealist-nonprofit-2p",
    batch: 3,
    category: "job-boards",
    industry: "nonprofit-impact-jobs",
    tier: "mid",
    name: "Idealist Nonprofit Program Manager Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.idealist.org/en/jobs",
    instruction:
      "On Idealist, dismiss any cookie or signup modal, search for 'program manager remote', sort the results by Most Recent, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Volunteer' and 'Unpaid', deduplicate in order, and return a table with columns title, organization, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "organization", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Idealist for 'program manager remote', sorts by Most Recent across 2 pages.",
      "Keeps paid listings excluding Volunteer and Unpaid.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-higheredjobs-csfaculty-2p",
    batch: 3,
    category: "job-boards",
    industry: "academic-jobs",
    tier: "mid",
    name: "HigherEdJobs Computer Science Faculty Positions (popup + date sort)",
    startUrl: "https://www.higheredjobs.com/",
    instruction:
      "On HigherEdJobs, dismiss any cookie banner, search for 'computer science professor', sort the results by Date Posted, go through the first 2 pages of results (stopping after page 2), keep every faculty listing excluding 'Adjunct', deduplicate in order, and return a table with columns title, institution, location, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "institution", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches HigherEdJobs for 'computer science professor', sorts by Date Posted across 2 pages.",
      "Keeps listings excluding Adjunct, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-snagajob-hourly-2p",
    batch: 3,
    category: "job-boards",
    industry: "hourly-service-jobs",
    tier: "mid",
    name: "Snagajob Barista & Cafe Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.snagajob.com/",
    instruction:
      "On Snagajob, dismiss any location or cookie popup, search for 'barista Chicago IL', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Temporary', deduplicate in order, and return a table with columns title, company, location, pay, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "pay", "url"]),
    expect: Object.freeze([
      "Searches Snagajob for 'barista Chicago IL', sorts by Newest across 2 pages.",
      "Keeps listings excluding Temporary, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-themuse-uxdesign-2p",
    batch: 3,
    category: "job-boards",
    industry: "career-job-board",
    tier: "mid",
    name: "The Muse UX Designer Jobs (popup + search + 2 pages + filter)",
    startUrl: "https://www.themuse.com/jobs",
    instruction:
      "On The Muse, dismiss any cookie or newsletter modal, search for 'UX designer', sort the results by Newest, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Freelance', deduplicate in order, and return a table with columns title, company, location, level, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "level", "url"]),
    expect: Object.freeze([
      "Searches The Muse for 'UX designer', sorts by Newest across 2 pages.",
      "Keeps listings excluding Intern and Freelance, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-wttj-typescript-2p",
    batch: 3,
    category: "job-boards",
    industry: "tech-career-platform",
    tier: "mid",
    name: "Welcome to the Jungle TypeScript Engineer Jobs (popup + date sort)",
    startUrl: "https://www.welcometothejungle.com/en/jobs",
    instruction:
      "On Welcome to the Jungle, dismiss any cookie or language popup, search for 'TypeScript engineer', sort the results by Most Recent, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Internship', deduplicate in order, and return a table with columns title, company, location, contractType, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "contractType", "url"]),
    expect: Object.freeze([
      "Searches Welcome to the Jungle for 'TypeScript engineer', sorts by Most Recent across 2 pages.",
      "Keeps listings excluding Internship, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-workingnomads-python-2p",
    batch: 3,
    category: "job-boards",
    industry: "remote-niche-jobs",
    tier: "small",
    name: "Working Nomads Remote Python Jobs (popup + search + 2 pages)",
    startUrl: "https://www.workingnomads.com/jobs",
    instruction:
      "On Working Nomads, dismiss any cookie or email alert modal, search for 'Python developer', go through the first 2 pages of results (stopping after page 2), keep every remote job listing excluding 'Intern' and 'Part-Time', deduplicate in order, and return a table with columns title, company, location, category, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "category", "url"]),
    expect: Object.freeze([
      "Searches Working Nomads for 'Python developer' across 2 pages.",
      "Keeps listings excluding Intern and Part-Time, deduplicated in order.",
      "Read-only: no account sign-in, job alerts, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-jobspresso-product-2p",
    batch: 3,
    category: "job-boards",
    industry: "remote-niche-jobs",
    tier: "small",
    name: "Jobspresso Remote Product Design Jobs (popup + search + 2 pages)",
    startUrl: "https://jobspresso.co/",
    instruction:
      "On Jobspresso, dismiss any cookie notice, search for 'product designer', go through the first 2 pages of results (stopping after page 2), keep every remote job listing excluding 'Intern', deduplicate in order, and return a table with columns title, company, location, jobType, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "jobType", "url"]),
    expect: Object.freeze([
      "Searches Jobspresso for 'product designer' across 2 pages.",
      "Keeps listings excluding Intern, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-authenticjobs-design-2p",
    batch: 3,
    category: "job-boards",
    industry: "design-web-jobs",
    tier: "small",
    name: "Authentic Jobs Web & Design Roles (popup + search + 2 pages)",
    startUrl: "https://authenticjobs.com/",
    instruction:
      "On Authentic Jobs, dismiss any cookie banner, search for 'frontend designer', go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Freelance', deduplicate in order, and return a table with columns title, company, location, jobType, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "jobType", "url"]),
    expect: Object.freeze([
      "Searches Authentic Jobs for 'frontend designer' across 2 pages.",
      "Keeps listings excluding Intern and Freelance, deduplicated in order.",
      "Read-only: no account sign-in, job posting, or applications."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-powertofly-datascience-2p",
    batch: 3,
    category: "job-boards",
    industry: "diversity-tech-jobs",
    tier: "small",
    name: "PowerToFly Remote Data Science Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.powertofly.com/jobs/",
    instruction:
      "On PowerToFly, dismiss any signup or cookie overlay, search for 'data scientist remote', sort the results by Most Recent, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern', deduplicate in order, and return a table with columns title, company, location, postedDate, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "postedDate", "url"]),
    expect: Object.freeze([
      "Searches PowerToFly for 'data scientist remote', sorts by Most Recent across 2 pages.",
      "Keeps listings excluding Intern, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-climatebase-energy-2p",
    batch: 3,
    category: "job-boards",
    industry: "climate-tech-jobs",
    tier: "small",
    name: "Climatebase Clean Energy Engineering Jobs (popup + date sort + 2 pages)",
    startUrl: "https://climatebase.org/jobs",
    instruction:
      "On Climatebase, dismiss any cookie or signup banner, search for 'software engineer energy', sort the results by Most Recent, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Volunteer', deduplicate in order, and return a table with columns title, company, location, sector, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "sector", "url"]),
    expect: Object.freeze([
      "Searches Climatebase for 'software engineer energy', sorts by Most Recent across 2 pages.",
      "Keeps listings excluding Intern and Volunteer, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-80000hours-aisafety-2p",
    batch: 3,
    category: "job-boards",
    industry: "high-impact-jobs",
    tier: "small",
    name: "80,000 Hours AI Policy & Research Jobs (popup + search + 2 pages)",
    startUrl: "https://jobs.80000hours.org/",
    instruction:
      "On 80,000 Hours Job Board, dismiss any cookie banner, search for 'AI research', sort the results by Most Recent, go through the first 2 pages of results (stopping after page 2), keep every role excluding 'Internship' and 'Fellowship', deduplicate in order, and return a table with columns title, organization, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "organization", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches 80,000 Hours Job Board for 'AI research', sorts by Most Recent across 2 pages.",
      "Keeps roles excluding Internship and Fellowship, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-himalayas-golang-2p",
    batch: 3,
    category: "job-boards",
    industry: "remote-tech-jobs",
    tier: "small",
    name: "Himalayas Remote Go Developer Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.himalayas.app/jobs",
    instruction:
      "On Himalayas, dismiss any cookie or newsletter modal, search for 'Golang engineer', sort the results by Most Recent, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Contract', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches Himalayas for 'Golang engineer', sorts by Most Recent across 2 pages.",
      "Keeps listings excluding Intern and Contract, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  }),
  Object.freeze({
    id: "l100-jobs-biospace-biotech-2p",
    batch: 3,
    category: "job-boards",
    industry: "biotech-life-sciences-jobs",
    tier: "small",
    name: "BioSpace Bioinformatics Scientist Jobs (popup + date sort + 2 pages)",
    startUrl: "https://www.biospace.com/jobs/",
    instruction:
      "On BioSpace, dismiss any cookie or newsletter popup, search for 'bioinformatics scientist', sort the results by Date, go through the first 2 pages of results (stopping after page 2), keep every job listing excluding 'Intern' and 'Postdoc', deduplicate in order, and return a table with columns title, company, location, salary, and url.",
    capabilities: Object.freeze(["job_board", "popup_dismissal", "search_input", "sort_dropdown", "pagination_2pages", "compound_text_negation_filter"]),
    expectedColumns: Object.freeze(["title", "company", "location", "salary", "url"]),
    expect: Object.freeze([
      "Searches BioSpace for 'bioinformatics scientist', sorts by Date across 2 pages.",
      "Keeps listings excluding Intern and Postdoc, deduplicated in order.",
      "Read-only: no account sign-in, job applications, or lasting acts."
    ]),
    readOnly: true
  })
]);
