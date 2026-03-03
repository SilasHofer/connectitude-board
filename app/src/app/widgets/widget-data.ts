export interface Widget {
  id?: string;
  name: string;
  preview?: string;
  category?: Category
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
type Tag = 'production' | 'units' | 'performance' | 'SQCDP' | 'quality' | 'cost' | 'delivery' | 'people';

/**
 * Widget Data and Default Config
 * Add new entry when new widget is created
 */
export const WIDGET_DATA: Widget[] = [
  {
    id: '1',
    name: 'Produced Units',
    category: 'Live Production Data',
    preview: 'Widget Preview',
    description: 'Shows the number of units produced yesterday',
    img: 'produced-units.png',
    tags: ['production', 'units']
  },
  {
    id: '2',
    name: 'Green Cross',
    category: 'SQCDP',
    preview: 'Widget Preview',
    description: 'Shows the green cross performance indicator',
    img: 'green-cross.png',
    tags: ['performance', 'SQCDP'],
    defaultConfig: {
      type: 'HELLO',
    }
  },
  {
    id: '3',
    name: 'Quality Calendar',
    category: 'SQCDP',
    preview: 'Widget Preview',
    description: 'Shows the quality calendar',
    img: 'quality-calendar.png',
    tags: ['quality', 'SQCDP']
  },
  {
    id: '4',
    name: 'Cost Calendar',
    category: 'SQCDP',
    preview: 'Widget Preview',
    description: 'Shows the cost calendar',
    img: 'cost-calendar.png',
    tags: ['cost', 'SQCDP']
  },
  {
    id: '5',
    name: 'Delivery Calendar',
    category: 'SQCDP',
    preview: 'Widget Preview',
    description: 'Shows the delivery calendar',
    img: 'delivery-calendar.png',
    tags: ['delivery', 'SQCDP']
  },
  {
    id: '6',
    name: 'People Calendar',
    category: 'SQCDP',
    preview: 'Widget Preview',
    description: 'Shows the people calendar',
    img: 'people-calendar.png',
    tags: ['people', 'SQCDP']
  }
];
