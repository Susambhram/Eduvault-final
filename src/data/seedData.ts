import {
  AnnouncementItem,
  AssignmentItem,
  BranchName,
  DemoAccount,
  PracticeTest,
  ResourceCategory,
  ResourceItem,
  SemesterName,
  SubjectInfo,
} from '../types/eduvault';

export const PROJECT_CONTEXT = {
  productName: 'EduVault',
  subtitle: 'A Smart Academic Platform',
  institution: 'Rajarajeswari College of Engineering (RRCE)',
  department: 'Computer Science and Engineering',
  academicYear: '2026–27',
  cohort: 'CSE · First Semester · Section C',
  courseTitle: 'Innovation Design Thinking',
  courseCode: 'B25IDL108',
  guide: 'Prof. S. H.',
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'student',
    identifier: '1RR26CS042',
    password: 'StudentDemo2026!',
    displayName: 'Demo Student',
  },
  {
    role: 'faculty',
    identifier: 'prof.sh@rrce.edu',
    password: 'FacultyDemo2026!',
    displayName: 'Demo Faculty',
  },
];

export const BRANCHES: BranchName[] = [
  'Computer Science',
  'Electronics',
  'Mechanical',
  'Civil',
  'Information Science',
];

export const SEMESTERS: SemesterName[] = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
];

export const RESOURCE_CATEGORIES: ResourceCategory[] = [
  'Notes',
  'Previous Papers',
  'Model Papers',
  'Laboratory Programs',
  'Assignments',
  'Reference Materials',
];

export const SUBJECTS: SubjectInfo[] = [
  {
    code: 'CS101',
    name: 'Programming in C',
    semester: 'Semester 1',
    branches: ['Computer Science', 'Information Science', 'Electronics'],
    credits: 4,
  },
  {
    code: 'MA101',
    name: 'Mathematics-I',
    semester: 'Semester 1',
    branches: ['Computer Science', 'Information Science', 'Electronics', 'Mechanical', 'Civil'],
    credits: 4,
  },
  {
    code: 'PH101',
    name: 'Physics',
    semester: 'Semester 1',
    branches: ['Computer Science', 'Electronics', 'Mechanical'],
    credits: 4,
  },
  {
    code: 'EE101',
    name: 'Basic Electrical',
    semester: 'Semester 1',
    branches: ['Computer Science', 'Information Science', 'Electronics', 'Mechanical', 'Civil'],
    credits: 3,
  },
  {
    code: 'HU101',
    name: 'Communication Skills',
    semester: 'Semester 1',
    branches: ['Computer Science', 'Information Science', 'Electronics', 'Mechanical', 'Civil'],
    credits: 2,
  },
  {
    code: 'CS201',
    name: 'Data Structures',
    semester: 'Semester 2',
    branches: ['Computer Science', 'Information Science'],
    credits: 4,
  },
  {
    code: 'MA201',
    name: 'Mathematics-II',
    semester: 'Semester 2',
    branches: ['Computer Science', 'Information Science', 'Electronics', 'Mechanical', 'Civil'],
    credits: 4,
  },
];

export const SEED_RESOURCES: ResourceItem[] = [
  {
    id: 'res-cs101-notes-1',
    title: 'Module 1–3: Pointers, Arrays & Dynamic Memory Allocation in C',
    branch: 'Computer Science',
    academicYear: '2026-27',
    semester: 'Semester 1',
    subjectCode: 'CS101',
    subjectName: 'Programming in C',
    category: 'Notes',
    fileType: 'PDF',
    fileSizeLabel: '2.4 MB',
    uploadedBy: 'Dept. of CSE (Demo Sample)',
    updatedAt: '2026-11-18',
    description:
      'Structured lecture notes covering pointer arithmetic, pass-by-reference, 2D arrays, malloc/calloc/realloc, and common segmentation fault pitfalls.',
    previewContent: `UNIT I–III · PROGRAMMING IN C (CS101)\n\n1. Pointer Fundamentals\nA pointer variable stores the memory address of another variable of matching base type.\n• Declaration: int *ptr = &value;\n• Dereferencing: *ptr accesses the stored integer.\n• Pointer arithmetic advances by sizeof(base_type) bytes per increment.\n\n2. Dynamic Memory Allocation (<stdlib.h>)\n• malloc(size_t bytes): Allocates uninitialized contiguous block on heap.\n• calloc(size_t n, size_t size): Allocates zero-initialized array.\n• realloc(void *ptr, size_t new_size): Resizes existing heap allocation.\n• free(void *ptr): Releases heap block to avoid memory leaks.\n\n3. Exam Focus Checklist\nTrace pointer swaps, distinguish char *s vs char s[], and verify NULL checks after every allocation.`,
    isDemoSample: true,
  },
  {
    id: 'res-ma101-notes-1',
    title: 'Differential Calculus, Taylor Series & Polar Curves Compendium',
    branch: 'Computer Science',
    academicYear: '2026-27',
    semester: 'Semester 1',
    subjectCode: 'MA101',
    subjectName: 'Mathematics-I',
    category: 'Notes',
    fileType: 'PDF',
    fileSizeLabel: '3.1 MB',
    uploadedBy: 'Dept. of Mathematics (Demo Sample)',
    updatedAt: '2026-11-14',
    description:
      'Worked derivations for Maclaurin expansions, curvature in Cartesian & polar coordinates, and indeterminate forms via L’Hôpital’s rule.',
    previewContent: `MATHEMATICS-I (MA101) · DIFFERENTIAL CALCULUS\n\n1. Maclaurin & Taylor Series\nf(x) = f(0) + x f'(0) + (x²/2!) f''(0) + (x³/3!) f'''(0) + ...\n\n2. Angle Between Radius Vector and Tangent\ntan(φ) = r · (dθ / dr)\nPedal equation relation: 1/p² = 1/r² + (1/r⁴)(dr/dθ)²\n\n3. Radius of Curvature\nCartesian: ρ = [1 + (y₁)²]^(3/2) / y₂\nPolar: ρ = (r² + r₁²)^(3/2) / (r² + 2r₁² - r·r₂)`,
    isDemoSample: true,
  },
  {
    id: 'res-ph101-notes-1',
    title: 'Quantum Mechanics, Lasers & Optical Fiber Waveguides',
    branch: 'Computer Science',
    academicYear: '2026-27',
    semester: 'Semester 1',
    subjectCode: 'PH101',
    subjectName: 'Physics',
    category: 'Notes',
    fileType: 'PDF',
    fileSizeLabel: '2.8 MB',
    uploadedBy: 'Dept. of Physics (Demo Sample)',
    updatedAt: '2026-11-10',
    description:
      'Syllabus-aligned module notes covering de Broglie matter waves, Heisenberg uncertainty, Einstein coefficients, and numerical aperture of optical fibers.',
    previewContent: `ENGINEERING PHYSICS (PH101) · QUANTUM & OPTICS\n\n1. De Broglie Wavelength\nλ = h / (m·v) = h / √(2·m·e·V)\n\n2. Laser Action & Einstein Coefficients\nRatio of spontaneous to stimulated emission rates: A₂₁ / B₂₁ = (8πhν³) / c³.\nPopulation inversion requires metastable upper energy states.\n\n3. Optical Fiber Numerical Aperture\nNA = √(n₁² - n₂²) = n₀ · sin(θ_acceptance)`,
    isDemoSample: true,
  },
  {
    id: 'res-ee101-notes-1',
    title: 'DC Circuits, AC Phasors & Single-Phase Transformers Summary',
    branch: 'Electronics',
    academicYear: '2026-27',
    semester: 'Semester 1',
    subjectCode: 'EE101',
    subjectName: 'Basic Electrical',
    category: 'Notes',
    fileType: 'PDF',
    fileSizeLabel: '1.9 MB',
    uploadedBy: 'Dept. of EEE (Demo Sample)',
    updatedAt: '2026-11-08',
    description:
      'Mesh and nodal analysis examples, RMS/average values of sinusoidal waveforms, power factor triangles, and transformer EMF equation.',
    previewContent: `BASIC ELECTRICAL ENGINEERING (EE101)\n\n1. Kirchhoff Laws & Nodal Analysis\nΣI = 0 at every node; ΣV = 0 around every closed loop.\n\n2. Single-Phase AC Power\nActive Power P = V·I·cos(φ) [W]\nReactive Power Q = V·I·sin(φ) [VAR]\nApparent Power S = V·I [VA]\n\n3. Transformer EMF Equation\nE = 4.44 · f · N · Φ_max`,
    isDemoSample: true,
  },
  {
    id: 'res-hu101-ref-1',
    title: 'Technical Documentation, Abstract Writing & Oral Presentation Rubric',
    branch: 'Computer Science',
    academicYear: '2026-27',
    semester: 'Semester 1',
    subjectCode: 'HU101',
    subjectName: 'Communication Skills',
    category: 'Reference Materials',
    fileType: 'PDF',
    fileSizeLabel: '1.1 MB',
    uploadedBy: 'Dept. of Humanities (Demo Sample)',
    updatedAt: '2026-11-05',
    description:
      'Structuring engineering abstracts, formal technical reports, active listening frameworks, and presentation pacing benchmarks.',
    previewContent: `COMMUNICATION SKILLS (HU101)\n\n1. Structure of a Technical Abstract\n• Problem Context (1–2 sentences)\n• Methodology & Architecture\n• Key Quantitative or Qualitative Outcome\n\n2. Concise Technical Prose\nPrefer active voice, measurable verbs, and unambiguous antecedent references.`,
    isDemoSample: true,
  },
  {
    id: 'res-cs201-notes-1',
    title: 'Stacks, Queues, Linked Lists & Binary Search Trees',
    branch: 'Computer Science',
    academicYear: '2026-27',
    semester: 'Semester 2',
    subjectCode: 'CS201',
    subjectName: 'Data Structures',
    category: 'Notes',
    fileType: 'PDF',
    fileSizeLabel: '3.6 MB',
    uploadedBy: 'Dept. of CSE (Demo Sample)',
    updatedAt: '2026-11-12',
    description:
      'Asymptotic time complexity analysis, infix-to-postfix stack conversion, circular queues, doubly linked lists, and BST traversals.',
    previewContent: `DATA STRUCTURES (CS201)\n\n1. Stack Applications\n• Infix to Postfix conversion using operator precedence stack\n• Recursive call-frame unwinding\n\n2. Binary Search Tree Invariants\nLeft subtree keys < Node key < Right subtree keys.\nIn-order traversal yields sorted ascending sequence in O(n).`,
    isDemoSample: true,
  },
  {
    id: 'res-cs101-prev-1',
    title: 'CS101 End-Semester Question Paper (Jan 2026 Reference Set)',
    branch: 'Computer Science',
    academicYear: '2025-26',
    semester: 'Semester 1',
    subjectCode: 'CS101',
    subjectName: 'Programming in C',
    category: 'Previous Papers',
    fileType: 'PDF',
    fileSizeLabel: '980 KB',
    uploadedBy: 'Exam Cell Archive (Demo Sample)',
    updatedAt: '2026-02-10',
    description:
      '100-mark university pattern question paper covering control flow, functions, recursion, strings, structures, and file I/O.',
    previewContent: `END-SEMESTER EXAMINATION · CS101 PROGRAMMING IN C\nTime: 3 Hours | Max Marks: 100\n\nPart A (Module 1 & 2):\n1. Differentiate between while and do-while loops with a flowchart. (6M)\n2. Write a C program to compute the transpose of an m×n matrix. (8M)\n\nPart B (Module 3 & 4):\n3. Explain recursion with a trace of factorial(5) and binary search. (10M)\n4. Define a structure Student(usn, name, marks[3]) and sort by average. (10M)`,
    isDemoSample: true,
  },
  {
    id: 'res-ma101-prev-1',
    title: 'MA101 End-Semester Question Paper (Jan 2026 Reference Set)',
    branch: 'Computer Science',
    academicYear: '2025-26',
    semester: 'Semester 1',
    subjectCode: 'MA101',
    subjectName: 'Mathematics-I',
    category: 'Previous Papers',
    fileType: 'PDF',
    fileSizeLabel: '1.2 MB',
    uploadedBy: 'Exam Cell Archive (Demo Sample)',
    updatedAt: '2026-02-12',
    description:
      'Previous paper featuring polar curves, partial differentiation, Jacobians, and first-order differential equations.',
    previewContent: `END-SEMESTER EXAMINATION · MA101 MATHEMATICS-I\nTime: 3 Hours | Max Marks: 100\n\n1. Find the angle of intersection between r = a(1 + cos θ) and r = b(1 - cos θ). (7M)\n2. Using Maclaurin's series, expand log(1 + sin x) up to x⁴. (7M)\n3. If u = f(x-y, y-z, z-x), show that ∂u/∂x + ∂u/∂y + ∂u/∂z = 0. (8M)`,
    isDemoSample: true,
  },
  {
    id: 'res-ph101-model-1',
    title: 'PH101 Model Question Paper with Marking Scheme Blueprint',
    branch: 'Computer Science',
    academicYear: '2026-27',
    semester: 'Semester 1',
    subjectCode: 'PH101',
    subjectName: 'Physics',
    category: 'Model Papers',
    fileType: 'PDF',
    fileSizeLabel: '1.4 MB',
    uploadedBy: 'Dept. of Physics (Demo Sample)',
    updatedAt: '2026-11-19',
    description:
      'Model question paper designed for 2026–27 internal & semester preparation with step-by-step mark distribution.',
    previewContent: `MODEL QUESTION PAPER (2026–27) · PH101 ENGINEERING PHYSICS\n\nSection I — Quantum & Wave Mechanics\nQ1(a) Derive Schrödinger's time-independent wave equation in 1D. (8M)\nQ1(b) Calculate the de Broglie wavelength of an electron accelerated through 150 V. (6M)\n\nSection II — Photonics & Semiconductors\nQ2(a) Explain Fermi-Dirac distribution and temperature effect on Fermi level. (8M)`,
    isDemoSample: true,
  },
  {
    id: 'res-ma201-model-1',
    title: 'MA201 Model Question Paper: Vector Calculus & Laplace Transforms',
    branch: 'Information Science',
    academicYear: '2026-27',
    semester: 'Semester 2',
    subjectCode: 'MA201',
    subjectName: 'Mathematics-II',
    category: 'Model Papers',
    fileType: 'PDF',
    fileSizeLabel: '1.3 MB',
    uploadedBy: 'Dept. of Mathematics (Demo Sample)',
    updatedAt: '2026-11-15',
    description:
      'Model assessment paper covering Green’s theorem, Stokes’ theorem, Laplace inverse transforms, and PDE solutions.',
    previewContent: `MODEL QUESTION PAPER · MA201 MATHEMATICS-II\n\n1. Find div(F) and curl(F) for F = x²y i + y²z j + z²x k at (1, -1, 2). (6M)\n2. Solve y'' + 4y' + 3y = e^(-t) with y(0)=0, y'(0)=1 using Laplace transforms. (10M)`,
    isDemoSample: true,
  },
  {
    id: 'res-cs101-lab-1',
    title: 'Lab 04: Binary Search & Bubble Sort with Pointer Indexing',
    branch: 'Computer Science',
    academicYear: '2026-27',
    semester: 'Semester 1',
    subjectCode: 'CS101',
    subjectName: 'Programming in C',
    category: 'Laboratory Programs',
    fileType: 'C Source',
    fileSizeLabel: '14 KB',
    uploadedBy: 'CSE Lab Faculty (Demo Sample)',
    updatedAt: '2026-11-20',
    description:
      'Standard First Semester CSE laboratory program implementing integer array sorting and O(log n) binary search with boundary verification.',
    previewContent:
      'Implements ascending bubble sort followed by iterative binary search. Verify sorted order invariant before invoking binary_search().',
    codeLanguage: 'c',
    codeSnippet: `#include <stdio.h>

void bubble_sort(int arr[], int n) {
    for (int i = 0; i < n - 1; i++) {
        int swapped = 0;
        for (int j = 0; j < n - i - 1; j++) {
            if (arr[j] > arr[j + 1]) {
                int tmp = arr[j];
                arr[j] = arr[j + 1];
                arr[j + 1] = tmp;
                swapped = 1;
            }
        }
        if (!swapped) break;
    }
}

int binary_search(const int arr[], int n, int target) {
    int low = 0, high = n - 1;
    while (low <= high) {
        int mid = low + (high - low) / 2;
        if (arr[mid] == target) return mid;
        if (arr[mid] < target) low = mid + 1;
        else high = mid - 1;
    }
    return -1;
}

int main(void) {
    int data[] = {42, 17, 8, 91, 23, 56};
    int n = (int)(sizeof(data) / sizeof(data[0]));
    bubble_sort(data, n);
    int idx = binary_search(data, n, 23);
    printf("Sorted array element 23 found at index: %d\\n", idx);
    return 0;
}`,
    isDemoSample: true,
  },
  {
    id: 'res-cs101-lab-2',
    title: 'Lab 07: Matrix Multiplication & Dynamic Memory Validation',
    branch: 'Computer Science',
    academicYear: '2026-27',
    semester: 'Semester 1',
    subjectCode: 'CS101',
    subjectName: 'Programming in C',
    category: 'Laboratory Programs',
    fileType: 'C Source',
    fileSizeLabel: '16 KB',
    uploadedBy: 'CSE Lab Faculty (Demo Sample)',
    updatedAt: '2026-11-21',
    description:
      'Matrix compatibility verification (colsA == rowsB) and triple-nested multiplication loop with clean formatted output.',
    previewContent:
      'Verifies matrix dimension compatibility before computing C[i][j] = Σ A[i][k] * B[k][j].',
    codeLanguage: 'c',
    codeSnippet: `#include <stdio.h>

int main(void) {
    int A[2][3] = {{1, 2, 3}, {4, 5, 6}};
    int B[3][2] = {{7, 8}, {9, 10}, {11, 12}};
    int C[2][2] = {0};

    for (int i = 0; i < 2; i++) {
        for (int j = 0; j < 2; j++) {
            for (int k = 0; k < 3; k++) {
                C[i][j] += A[i][k] * B[k][j];
            }
        }
    }

    for (int i = 0; i < 2; i++) {
        for (int j = 0; j < 2; j++) {
            printf("%4d", C[i][j]);
        }
        printf("\\n");
    }
    return 0;
}`,
    isDemoSample: true,
  },
  {
    id: 'res-cs201-lab-1',
    title: 'Lab 02: Singly Linked List Insertion, Deletion & Traversal',
    branch: 'Computer Science',
    academicYear: '2026-27',
    semester: 'Semester 2',
    subjectCode: 'CS201',
    subjectName: 'Data Structures',
    category: 'Laboratory Programs',
    fileType: 'C Source',
    fileSizeLabel: '18 KB',
    uploadedBy: 'CSE Lab Faculty (Demo Sample)',
    updatedAt: '2026-11-16',
    description:
      'Node allocation via malloc, head/tail insertion, key-based deletion, and explicit memory cleanup.',
    previewContent:
      'Demonstrates pointer-linked node management in C with safe NULL termination.',
    codeLanguage: 'c',
    codeSnippet: `#include <stdio.h>
#include <stdlib.h>

struct Node {
    int data;
    struct Node *next;
};

struct Node *push_front(struct Node *head, int value) {
    struct Node *node = (struct Node *)malloc(sizeof(struct Node));
    if (!node) return head;
    node->data = value;
    node->next = head;
    return node;
}

void print_list(const struct Node *head) {
    while (head) {
        printf("%d -> ", head->data);
        head = head->next;
    }
    printf("NULL\\n");
}

int main(void) {
    struct Node *head = NULL;
    head = push_front(head, 30);
    head = push_front(head, 20);
    head = push_front(head, 10);
    print_list(head);
    return 0;
}`,
    isDemoSample: true,
  },
];

export const SEED_ASSIGNMENTS: AssignmentItem[] = [
  {
    id: 'asg-1',
    title: 'Assignment 01: Pointer Arithmetic & Dynamic Arrays',
    subjectCode: 'CS101',
    subjectName: 'Programming in C',
    branch: 'Computer Science',
    semester: 'Semester 1',
    dueDate: '2026-12-08',
    description:
      'Write modular C functions to reverse an integer array in-place using pointers, resize an array with realloc(), and submit printed trace tables.',
    facultyName: 'Prof. S. H.',
    status: 'In Progress',
    linkedResourceId: 'res-cs101-notes-1',
    isDemoSample: true,
  },
  {
    id: 'asg-2',
    title: 'Problem Set 02: Taylor Series & Polar Curvature Proofs',
    subjectCode: 'MA101',
    subjectName: 'Mathematics-I',
    branch: 'Computer Science',
    semester: 'Semester 1',
    dueDate: '2026-12-11',
    description:
      'Solve 8 graded exercises on Maclaurin expansions, pedal equations, and radius of curvature derivations from Module 2.',
    facultyName: 'Dept. of Mathematics',
    status: 'Pending',
    linkedResourceId: 'res-ma101-notes-1',
    isDemoSample: true,
  },
  {
    id: 'asg-3',
    title: 'Lab Record Review: Quantum & Optical Fiber Calculations',
    subjectCode: 'PH101',
    subjectName: 'Physics',
    branch: 'Computer Science',
    semester: 'Semester 1',
    dueDate: '2026-12-14',
    description:
      'Complete numerical aperture calculations and plot acceptance angle sensitivity curves for step-index fiber.',
    facultyName: 'Dept. of Physics',
    status: 'Pending',
    linkedResourceId: 'res-ph101-notes-1',
    isDemoSample: true,
  },
  {
    id: 'asg-4',
    title: 'Case Brief: Innovation Design Thinking — EduVault Empathy Map',
    subjectCode: 'HU101',
    subjectName: 'Communication Skills',
    branch: 'Computer Science',
    semester: 'Semester 1',
    dueDate: '2026-12-05',
    description:
      'Document student pain points across informal study-group file sharing and summarize structured taxonomy requirements for B25IDL108.',
    facultyName: 'Prof. S. H.',
    status: 'Completed',
    linkedResourceId: 'res-hu101-ref-1',
    isDemoSample: true,
  },
];

export const SEED_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'CSE First Semester Section C — Internal Assessment I Schedule',
    subjectCode: 'CS101',
    subjectName: 'Programming in C',
    priority: 'Urgent',
    publishedAt: '2026-11-29',
    author: 'Dept. of CSE · RRCE',
    content:
      'Internal Assessment I covers Modules 1 and 2 across CS101, MA101, PH101, and EE101. Verified model papers and revision notes are indexed in the Library.',
    isRead: false,
    isDemoSample: true,
  },
  {
    id: 'ann-2',
    title: 'Innovation Design Thinking (B25IDL108) Project Milestone Review',
    subjectCode: 'HU101',
    subjectName: 'Communication Skills',
    priority: 'Important',
    publishedAt: '2026-11-27',
    author: 'Prof. S. H.',
    content:
      'All CSE Section C teams must prepare their problem-statement brief and architecture walkthrough for next week’s studio review.',
    isRead: false,
    isDemoSample: true,
  },
  {
    id: 'ann-3',
    title: 'Updated C Programming Lab Programs 04 & 07 Uploaded',
    subjectCode: 'CS101',
    subjectName: 'Programming in C',
    priority: 'General',
    publishedAt: '2026-11-22',
    author: 'CSE Lab Coordinator',
    content:
      'Annotated source listings for binary search, bubble sort, and matrix multiplication are now available under Laboratory Programs.',
    isRead: true,
    isDemoSample: true,
  },
];

export const PRACTICE_TESTS: PracticeTest[] = [
  {
    id: 'test-cs101',
    title: 'Programming in C — Pointers, Arrays & Control Flow',
    subjectCode: 'CS101',
    subjectName: 'Programming in C',
    semester: 'Semester 1',
    durationMinutes: 10,
    description: 'Assess core understanding of C memory layout, pointer dereferencing, loops, and functions.',
    questions: [
      {
        id: 'q-cs101-1',
        topic: 'Pointers & Memory',
        prompt: 'Which standard library function allocates zero-initialized contiguous memory for an array of elements?',
        options: ['malloc()', 'calloc()', 'realloc()', 'memset()'],
        correctIndex: 1,
        explanation: 'calloc(n, size) allocates n elements of size bytes and initializes all bits to zero.',
      },
      {
        id: 'q-cs101-2',
        topic: 'Pointer Arithmetic',
        prompt: 'If int *p points to address 1000 and sizeof(int) is 4 bytes, what address does (p + 3) evaluate to?',
        options: ['1003', '1006', '1012', '1016'],
        correctIndex: 2,
        explanation: 'Pointer addition scales by sizeof(base_type): 1000 + 3 × 4 = 1012.',
      },
      {
        id: 'q-cs101-3',
        topic: 'Control Flow',
        prompt: 'How many times is the body of a do-while loop guaranteed to execute even if the condition is initially false?',
        options: ['0 times', '1 time', '2 times', 'Infinite times'],
        correctIndex: 1,
        explanation: 'do-while evaluates its loop condition after executing the loop body once.',
      },
      {
        id: 'q-cs101-4',
        topic: 'Arrays & Strings',
        prompt: 'In C, what character automatically terminates every string literal such as "RRCE"?',
        options: ["'\\n'", "'\\0'", "'EOF'", "' '"],
        correctIndex: 1,
        explanation: 'C strings are null-terminated with the ASCII NUL character (\\0).',
      },
      {
        id: 'q-cs101-5',
        topic: 'Functions & Scope',
        prompt: 'What happens when an array name is passed as an argument to a C function?',
        options: [
          'The entire array is deep-copied onto the stack',
          'It decays to a pointer to its first element',
          'A compile-time error occurs unless const is added',
          'Only the last element is passed',
        ],
        correctIndex: 1,
        explanation: 'Array arguments decay to a pointer to element 0, allowing in-place modification.',
      },
    ],
  },
  {
    id: 'test-ma101',
    title: 'Mathematics-I — Calculus, Series & Polar Curves',
    subjectCode: 'MA101',
    subjectName: 'Mathematics-I',
    semester: 'Semester 1',
    durationMinutes: 10,
    description: 'Module 1–2 diagnostic covering Maclaurin series, polar tangents, and curvature formulas.',
    questions: [
      {
        id: 'q-ma101-1',
        topic: 'Polar Curves',
        prompt: 'For a polar curve r = f(θ), what is the expression for tan(φ), where φ is the angle between radius vector and tangent?',
        options: ['r · (dr/dθ)', 'r · (dθ/dr)', '(1/r) · (dr/dθ)', 'r² · (dθ/dr)'],
        correctIndex: 1,
        explanation: 'The standard polar tangent relation is tan(φ) = r · (dθ / dr).',
      },
      {
        id: 'q-ma101-2',
        topic: 'Series Expansion',
        prompt: 'What is the coefficient of x² in the Maclaurin expansion of e^x?',
        options: ['1', '1/2', '1/3', '2'],
        correctIndex: 1,
        explanation: 'e^x = 1 + x + x²/2! + x³/3! + ..., so the coefficient of x² is 1/2.',
      },
      {
        id: 'q-ma101-3',
        topic: 'Partial Derivatives',
        prompt: 'If z = x² + y² and x = r cos θ, y = r sin θ, what is ∂z/∂r?',
        options: ['2r', 'r²', '2r cos θ', '0'],
        correctIndex: 0,
        explanation: 'Since z = r²(cos²θ + sin²θ) = r², ∂z/∂r = 2r.',
      },
      {
        id: 'q-ma101-4',
        topic: 'Curvature',
        prompt: 'The curvature κ at a point on a curve with radius of curvature ρ is defined as:',
        options: ['κ = ρ²', 'κ = 1 / ρ', 'κ = 2ρ', 'κ = √ρ'],
        correctIndex: 1,
        explanation: 'Curvature is the reciprocal of the radius of curvature: κ = 1/ρ.',
      },
    ],
  },
  {
    id: 'test-ph101',
    title: 'Physics — Quantum Mechanics & Optical Fibers',
    subjectCode: 'PH101',
    subjectName: 'Physics',
    semester: 'Semester 1',
    durationMinutes: 8,
    description: 'Check conceptual readiness across matter waves, laser emission, and optical waveguide propagation.',
    questions: [
      {
        id: 'q-ph101-1',
        topic: 'Quantum Mechanics',
        prompt: 'According to de Broglie’s hypothesis, the wavelength λ of a particle of momentum p is:',
        options: ['h · p', 'h / p', 'p / h', 'h · c / p'],
        correctIndex: 1,
        explanation: 'Matter-wave wavelength is given by λ = h / p.',
      },
      {
        id: 'q-ph101-2',
        topic: 'Lasers',
        prompt: 'Which physical condition is essential for sustained laser amplification inside an optical resonator?',
        options: ['Thermal equilibrium', 'Population inversion', 'Total internal absorption', 'Zero spontaneous emission'],
        correctIndex: 1,
        explanation: 'Population inversion (N₂ > N₁) ensures stimulated emission exceeds absorption.',
      },
      {
        id: 'q-ph101-3',
        topic: 'Optical Fibers',
        prompt: 'For total internal reflection inside an optical fiber, the refractive index of core (n₁) and cladding (n₂) must satisfy:',
        options: ['n₁ < n₂', 'n₁ = n₂', 'n₁ > n₂', 'n₁ = 0'],
        correctIndex: 2,
        explanation: 'Light must travel from an optically denser core (n₁) toward a rarer cladding (n₂).',
      },
      {
        id: 'q-ph101-4',
        topic: 'Uncertainty Principle',
        prompt: 'Heisenberg’s uncertainty principle sets a fundamental lower bound on the simultaneous measurement precision of:',
        options: ['Mass and charge', 'Position and momentum', 'Temperature and volume', 'Resistance and voltage'],
        correctIndex: 1,
        explanation: 'Δx · Δp ≥ ħ / 2 relates conjugate position and momentum uncertainties.',
      },
    ],
  },
  {
    id: 'test-cs201',
    title: 'Data Structures — Stacks, Linked Lists & Trees',
    subjectCode: 'CS201',
    subjectName: 'Data Structures',
    semester: 'Semester 2',
    durationMinutes: 8,
    description: 'Practice questions on linear and hierarchical data structures and asymptotic complexity.',
    questions: [
      {
        id: 'q-cs201-1',
        topic: 'Stacks',
        prompt: 'Which traversal/ordering discipline does a standard Stack enforce?',
        options: ['FIFO (First In, First Out)', 'LIFO (Last In, First Out)', 'Random access', 'Priority-only'],
        correctIndex: 1,
        explanation: 'Push and pop operate on the top element, enforcing Last In, First Out.',
      },
      {
        id: 'q-cs201-2',
        topic: 'Binary Search Trees',
        prompt: 'Which traversal of a valid Binary Search Tree produces keys in ascending sorted order?',
        options: ['Pre-order', 'In-order', 'Post-order', 'Level-order'],
        correctIndex: 1,
        explanation: 'In-order traversal visits Left → Root → Right, yielding sorted ascending keys.',
      },
      {
        id: 'q-cs201-3',
        topic: 'Linked Lists',
        prompt: 'What is the time complexity to insert a new node at the beginning (head) of a singly linked list?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        correctIndex: 0,
        explanation: 'Updating the new node’s next pointer and reassigning head takes constant O(1) time.',
      },
      {
        id: 'q-cs201-4',
        topic: 'Asymptotic Analysis',
        prompt: 'What is the worst-case time complexity of binary search on a sorted array of n elements?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
        correctIndex: 1,
        explanation: 'Each comparison halves the search interval, giving O(log n) steps.',
      },
    ],
  },
];

export const AI_SUGGESTED_PROMPTS = [
  'Explain dynamic memory allocation (malloc vs calloc) in CS101',
  'How do I derive the polar tangent angle tan(φ) in MA101?',
  'Summarize optical fiber numerical aperture for PH101',
  'Generate 3 practice viva questions on Binary Search in C',
];
