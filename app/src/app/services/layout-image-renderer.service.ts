import { Injectable } from '@angular/core';
import domtoimage from 'dom-to-image-more';
import { LayoutRendererService, LoadableWidget, WidgetConfig } from './layout-renderer.service';

@Injectable({
  providedIn: 'root'
})
export class LayoutImageRendererService {
  constructor(private layoutRenderer: LayoutRendererService) {}

  async renderLayoutToPng(widgets: WidgetConfig[], className = 'grid-stack-preview'): Promise<string> {
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '0';
    container.style.top = '0';
    container.style.width = '1200px';
    container.style.minHeight = '800px';
    container.style.padding = '16px';
    container.style.opacity = '0';
    container.style.pointerEvents = 'none';
    container.style.zIndex = '-1000';

    const gridContainer = document.createElement('div');
    gridContainer.className = className;
    gridContainer.style.minHeight = '800px';
    container.appendChild(gridContainer);
    document.body.appendChild(container);

    const {grid, componentRefs} = this.layoutRenderer.renderLayout(
      gridContainer,
      widgets,
      {
        cellHeight: '55',
        margin: 16,
        staticGrid: true,
      }
    );

    try {
      const readyPromises = componentRefs
        .filter(ref => 'isReady' in ref.instance)
        .map(ref => (ref.instance as LoadableWidget).isReady());

      if (readyPromises.length > 0) {
        await Promise.race([
          Promise.all(readyPromises),
          new Promise(resolve => setTimeout(resolve, 3000))
        ]);
      } else {
        await new Promise(resolve => setTimeout(resolve, 1500));
      }

      await new Promise(resolve => setTimeout(resolve, 300));

      const maxY = widgets.reduce((bottom, widget) => Math.max(bottom, widget.y + widget.h), 0);
      const heightNeeded = Math.max(800, (maxY * 55) + (maxY * 16) + 32);

      return await domtoimage.toPng(gridContainer, {
        width: 1200,
        height: heightNeeded,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left',
        },
        cacheBust: true
      });
    } finally {
      this.layoutRenderer.cleanupComponents(componentRefs);
      grid.destroy(true);
      document.body.removeChild(container);
    }
  }

  buildInputsFromComponentType(componentType: string | null | undefined): Record<string, any> | undefined {
    switch (componentType) {
      case 'calendar-quality':
        return {type: 'Quality'};
      case 'calendar-cost':
        return {type: 'Cost'};
      case 'calendar-delivery':
        return {type: 'Delivery'};
      case 'calendar-people':
        return {type: 'People'};
      default:
        return undefined;
    }
  }
}
