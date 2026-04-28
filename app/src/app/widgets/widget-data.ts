export interface Widget {
  id?: string;
  slug: string;
  name: string;
  preview?: string;
  category?: Category
  shortDescription?: string;
  description?: string;
  img?: string;
  tags?: Tag[];
  defaultConfig?: WidgetDefaultConfig;
}

export interface WidgetDefaultConfig {
  [key: string]: any;
}

/**
 * Categories
 * Add more if needed
 */
type Category = 'Live Production Data' | 'SQCDP' | 'Other';

/**
 * Tags
 * Add more if needed
 */
type Tag =
  'production'
  | 'units'
  | 'performance'
  | 'SQCDP'
  | 'quality'
  | 'cost'
  | 'delivery'
  | 'people'
  | 'Live Production Data'
  | 'Metric'
  | 'attendance'
  | 'todo'
  | '5s'
  | 'overview'
  | 'other';

/**
 * Widget Data and Default Config
 * Add new entry when new widget is created
 */

export const WIDGET_DATA: Widget[] = [
  {
    id: '1a',
    slug: 'produced-units-today',
    name: 'Produced Units (Today)',
    category: 'Live Production Data',
    preview: 'Widget Preview',
    shortDescription: 'Shows today\'s total number of units produced and trend versus yesterday.',
    description: 'Displays the total number of units produced today, compares it to yesterday and reports progress toward the daily target.',
    img: 'produced-units.png',
    tags: ['production', 'units']
  },
  {
    id: '1b',
    slug: 'produced-units-yesterday',
    name: 'Produced Units (Yesterday)',
    category: 'Live Production Data',
    preview: 'Widget Preview',
    shortDescription: 'Shows yesterday\'s total number of units produced and trend versus the day before.',
    description: 'Displays the total number of units produced yesterday, compares it to the prior day and reports progress toward the daily target.',
    img: 'produced-units.png',
    tags: ['production', 'units']
  },
  {
    id: '2a',
    slug: 'sqcdp',
    name: 'SQCDP',
    category: 'SQCDP',
    preview: 'Widget Preview',
    shortDescription: 'Unified overview of all five SQCDP pillars — Safety, Quality, Cost, Delivery, and People — in a single view.',
    description: 'Provides a consolidated overview of all SQCDP (Safety, Quality, Cost, Delivery, People) metrics in a single unified view. Ideal for daily stand-up meetings and team briefings, giving leaders an at-a-glance summary of operational health across all five pillars.',
    img: 'green-cross.png',
    tags: ['SQCDP', 'overview']
  },
  {
    id: '2',
    slug: 'green-cross',
    name: 'Green Cross',
    category: 'SQCDP',
    preview: 'Widget Preview',
    shortDescription: 'Tracks daily safety incidents and near-misses across the week in a visual cross format.',
    description: 'Visualizes the Green Cross safety performance indicator, tracking daily incident and near-miss records across the week. Helps teams monitor workplace safety trends, identify recurring risk areas, and maintain a culture of continuous safety improvement.',
    img: 'green-cross.png',
    tags: ['performance', 'SQCDP'],
    defaultConfig: {type: 'HELLO'}
  },
  {
    id: '3',
    slug: 'calendar-quality',
    name: 'Quality Calendar',
    category: 'SQCDP',
    preview: 'Widget Preview',
    shortDescription: 'Monthly calendar highlighting days with defects, rejections, or non-conformances.',
    description: 'Displays a monthly calendar view of quality performance metrics, highlighting days with defects, rejections, or non-conformances. Enables teams to spot patterns in quality issues over time and track the effectiveness of corrective actions taken.',
    img: 'quality-calendar.png',
    tags: ['quality', 'SQCDP']
  },
  {
    id: '4',
    slug: 'calendar-cost',
    name: 'Cost Calendar',
    category: 'SQCDP',
    preview: 'Widget Preview',
    shortDescription: 'Calendar view of daily cost performance showing over- and under-spend days against budget targets.',
    description: 'Tracks daily cost performance against budget targets in a calendar format, highlighting over- and under-spend days. Helps operations and finance teams stay on top of expenditure trends, react quickly to cost variances, and maintain financial discipline on the shop floor.',
    img: 'cost-calendar.png',
    tags: ['cost', 'SQCDP']
  },
  {
    id: '5',
    slug: 'calendar-delivery',
    name: 'Delivery Calendar',
    category: 'SQCDP',
    preview: 'Widget Preview',
    shortDescription: 'Calendar indicating whether daily shipment and fulfillment targets were met, missed, or exceeded.',
    description: 'Shows a calendar-based view of delivery performance, indicating whether daily shipment and fulfillment targets were met, missed, or exceeded. Supports on-time delivery goals by making schedule adherence visible and enabling prompt investigation of missed deliveries.',
    img: 'delivery-calendar.png',
    tags: ['delivery', 'SQCDP']
  },
  {
    id: '6',
    slug: 'calendar-people',
    name: 'People Calendar',
    category: 'SQCDP',
    preview: 'Widget Preview',
    shortDescription: 'Day-by-day calendar tracking absenteeism, headcount availability, and workforce engagement indicators.',
    description: 'Monitors people-related KPIs on a day-by-day calendar, including absenteeism, headcount availability, and workforce engagement indicators. Gives team leaders visibility into staffing patterns and helps identify people-related risks before they impact production.',
    img: 'people-calendar.png',
    tags: ['people', 'SQCDP']
  },
  {
    id: '7',
    slug: 'all-purpose',
    name: 'All Purpose',
    category: 'Live Production Data',
    preview: 'Widget Preview',
    shortDescription: 'Fully configurable widget that connects to any API endpoint to display custom production metrics.',
    description: 'A flexible, fully configurable widget that connects to any API endpoint and displays any production metric of your choice. Designed for teams with unique data sources or custom KPIs, it allows you to define the data source, display format, and refresh interval to suit your specific operational needs.',
    img: 'all-purpose.png',
    tags: ['Live Production Data']
  },
  {
    id: '8',
    slug: 'three-week-attendance',
    name: 'Three Week Attendance',
    category: 'Other',
    preview: 'Widget Preview',
    shortDescription: 'Rolling three-week view of employee presence, absence, and leave patterns across the team.',
    description: 'Provides a rolling three-week view of employee attendance data, showing presence, absence, and leave patterns across the team. Helps supervisors plan resource allocation, identify recurring absenteeism trends, and ensure adequate staffing levels are maintained week over week.',
    img: 'three-week-attendance.png',
    tags: ['attendance', 'people']
  },
  {
    id: '9',
    slug: 'todo',
    name: 'Todo',
    category: 'Other',
    preview: 'Widget Preview',
    shortDescription: 'Collaborative task widget for creating, assigning, and tracking action items directly from the dashboard.',
    description: 'A collaborative task management widget that lets teams create, assign, and track action items directly from the dashboard. Keeps outstanding tasks visible during daily huddles, ensures accountability for follow-ups, and helps drive continuous improvement initiatives to completion.',
    img: 'todo.png',
    tags: ['todo', 'people']
  },
  {
    id: '9a',
    slug: 'label-text-input',
    name: 'Label + Text Input',
    category: 'Other',
    preview: 'Widget Preview',
    shortDescription: 'Displays a customizable label with an inline text input field.',
    description: 'A simple interactive widget that lets users enter text. Good for quick notes or short task markers on dashboards.',
    img: 'label.png',
    tags: ['other']
  },
  {
    id: '10',
    slug: 'five-s',
    name: '5s',
    category: 'Other',
    preview: 'Widget Preview',
    shortDescription: 'Displays current 5S audit scores and tracks workplace organization progress over time.',
    description: 'Displays the current 5S (Sort, Set in Order, Shine, Standardize, Sustain) audit scores and status for the work area. Tracks scores over time to measure workplace organization progress, highlights areas requiring attention, and supports a culture of cleanliness and standardization on the shop floor.',
    img: '5s.png',
    tags: ['5s', 'people']
  },
  {
    id: '11',
    slug: 'five-s-custom-tasks',
    name: '5s With Custom Tasks',
    category: 'Other',
    preview: 'Widget Preview',
    shortDescription: 'Displays current 5S audit scores and tracks workplace organization progress over time.',
    description: 'Displays the current 5S (Sort, Set in Order, Shine, Standardize, Sustain) audit scores and status for the work area. Tracks scores over time to measure workplace organization progress, highlights areas requiring attention, and supports a culture of cleanliness and standardization on the shop floor.',
    img: '5s.png',
    tags: ['5s', 'people']
  },
];
