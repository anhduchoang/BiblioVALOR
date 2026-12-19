# Network maps: zoom, drag, clusters and style

The co-occurrence, collaboration, co-citation, bibliographic coupling, K2K article-based and weighted impact networks share one interactive map. This page explains its controls.

## Moving around

- **Pan:** drag the background.
- **Zoom:** use the scroll wheel, the **+** and **−** buttons above the map, or the bar on the right: **+** and **−** step by 10%, the slider and the percentage box set an exact zoom (20% to 1200%), and **100%** goes back to the start. **Fit** shows the whole map.
- **Find a node:** type part of a name in **Find a node** and press Enter to select the first match.

## Selecting nodes and clusters

- Click a node to highlight it. **Click highlights** chooses what is highlighted: **The node and its links** (default) or **Its whole cluster**.
- Click a cluster name in the legend to highlight the cluster. Untick the box beside it to hide the cluster.
- Many screens show the selected node's numbers under the map.

## Dragging

- Drag a node to move it. Hold Shift while dragging to move its whole cluster.
- **Drag moves** chooses the default: **One node** or **Its whole cluster**.

## The selection panel

When a node is selected, a panel lets you change its **Colour**, **Size (× usual)**, **Label size** and **Label** (automatic, always show, never show), highlight its cluster, or **Reset this node**.

When a cluster is selected, the panel lets you change the cluster's **Colour**, its own **Shape**, the **Size of its nodes**, **Its label size** and **Its labels**, or reset it. Press **Done** to close the panel.

## Layout and style

Open **Layout and style** under the map.

| Group | Control | What it does | Default |
| --- | --- | --- | --- |
| Layout | Shape of each cluster | As computed (force layout), circle (ring), filled circle, oval, spiral, star (largest node in the centre), grid, line | As computed |
| Layout | Place clusters | Where the force layout put them, around a circle, in a grid, in a row | Where the force layout put them |
| Layout | Space between clusters | 0.3 to 2.5 | 1 |
| Layout | Spread inside clusters | 0.2 to 3 | 1 |
| Layout | Back to the computed layout | Undoes shapes, placement and dragging | |
| Nodes | Node size shows | Its count in the data (occurrences, documents or citations), number of links, total link strength, same size for all | Its count in the data |
| Nodes | Node size | 0.3 to 3 times | 1 |
| Nodes | Label size | 6 to 30 points | 12 |
| Nodes | Labels shown | How many of the largest nodes are labelled | Depends on the screen (for example 35 for co-occurrence) |
| Nodes | Reset colours and sizes | Undoes colour, size and hidden-cluster changes | |
| Links and picture | Link visibility | 0 (hidden) to 1 | 0.35 |
| Links and picture | Show links between clusters | Off keeps only links inside clusters | On |
| Links and picture | Copy picture (SVG), Download SVG | The map as a vector picture, as it looks now | |

Changing the layout puts dragged nodes back into the shape.

## What is kept

Your edits (positions, shapes, colours, sizes, labels, hidden clusters) are kept for each map while the same nodes are shown, and are saved in project files. If a change in settings produces a different set of nodes, the map starts fresh.

Every map carries a small "BiblioVALOR" mark in the bottom-right corner, also in exported pictures. For print-quality figures, use **Save figure for a journal** under the map (see [Figures and tables](figures-and-tables.md)).
