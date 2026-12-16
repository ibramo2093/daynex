export interface DiscoveredCourseCandidate {
  provider: string;
  externalId: string;
  title: string;
  url: string;
  level: string;
  prerequisites: string;
  estimatedWorkload: string;
  relevance: string;
  isVerified: boolean;
  sourceKind: 'OFFICIAL_OPEN_CATALOG' | 'USER_SUPPLIED_URL';
  specialization: string;
}

export interface CourseSourceAdapter {
  readonly name: string;
  readonly sourceKind: 'OFFICIAL_OPEN_CATALOG' | 'USER_SUPPLIED_URL';
  search(specialization: string): Promise<DiscoveredCourseCandidate[]>;
}

const OPEN_CATALOG_ENTRIES: DiscoveredCourseCandidate[] = [
  {
    provider: 'Linux Foundation / CNCF',
    externalId: 'lfs158-kubernetes',
    title: 'Introduction to Kubernetes (LFS158)',
    url: 'https://training.linuxfoundation.org/training/introduction-to-kubernetes/',
    level: 'Intermediate',
    prerequisites: 'Linux CLI basics, container fundamentals',
    estimatedWorkload: '15–20 hours',
    relevance: 'Core container orchestration skills for DevOps and Cloud Engineering paths.',
    isVerified: true,
    sourceKind: 'OFFICIAL_OPEN_CATALOG',
    specialization: 'DevOps',
  },
  {
    provider: 'AWS Skill Builder',
    externalId: 'aws-cloud-practitioner-essentials',
    title: 'AWS Cloud Practitioner Essentials',
    url: 'https://explore.skillbuilder.aws/learn/course/external/view/elearning/134/aws-cloud-practitioner-essentials',
    level: 'Beginner',
    prerequisites: 'Basic IT networking concepts',
    estimatedWorkload: '6 hours',
    relevance: 'Establishes foundational Cloud Engineering architecture and IAM vocabulary.',
    isVerified: true,
    sourceKind: 'OFFICIAL_OPEN_CATALOG',
    specialization: 'Cloud Engineering',
  },
  {
    provider: 'MIT OpenCourseWare',
    externalId: 'mit-6-824-distributed-systems',
    title: '6.824 Distributed Systems',
    url: 'https://pdos.csail.mit.edu/6.824/',
    level: 'Advanced',
    prerequisites: 'Go programming, operating systems, networking',
    estimatedWorkload: '60+ hours',
    relevance: 'Deep systems engineering and fault-tolerance foundations for Software Development.',
    isVerified: true,
    sourceKind: 'OFFICIAL_OPEN_CATALOG',
    specialization: 'Software Development',
  },
  {
    provider: 'MIT OpenCourseWare',
    externalId: 'mit-missing-semester',
    title: 'The Missing Semester of Your CS Education',
    url: 'https://missing.csail.mit.edu/',
    level: 'Beginner',
    prerequisites: 'None',
    estimatedWorkload: '12 hours',
    relevance: 'Essential shell, Git, debugging, and DevOps tooling fluency.',
    isVerified: true,
    sourceKind: 'OFFICIAL_OPEN_CATALOG',
    specialization: 'DevOps',
  },
];

export class CuratedOpenCatalogAdapter implements CourseSourceAdapter {
  readonly name = 'CuratedOpenCatalog';
  readonly sourceKind = 'OFFICIAL_OPEN_CATALOG' as const;

  async search(specialization: string): Promise<DiscoveredCourseCandidate[]> {
    const q = specialization.trim().toLowerCase();
    return OPEN_CATALOG_ENTRIES.filter(
      (c) =>
        !q ||
        c.specialization.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.relevance.toLowerCase().includes(q),
    );
  }
}

export function deduplicateCourses(
  candidates: DiscoveredCourseCandidate[],
): DiscoveredCourseCandidate[] {
  const seen = new Set<string>();
  const unique: DiscoveredCourseCandidate[] = [];
  for (const item of candidates) {
    const key = `${item.provider.toLowerCase()}::${item.externalId.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  return unique;
}
