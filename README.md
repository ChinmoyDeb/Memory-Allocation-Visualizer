# Memory Allocation Visualizer — Operating System Concept Animation Tool

## Project Description

This project is a **web-based interactive animation and simulation tool** designed to visualize the core operating system concept of **Memory Allocation Strategies** through step-by-step animated demonstrations. Specifically, it supports the **First Fit, Best Fit, and Worst Fit** memory allocation algorithms, allowing users to explore how different strategies allocate processes to memory blocks dynamically.

The tool enables users to input custom memory block sizes and process sizes, and observe real-time algorithmic behavior with detailed visual feedback. It is implemented entirely with client-side web technologies and requires no backend or server dependencies. This ensures easy usage locally on any modern web browser across platforms such as Windows, macOS, and Linux.

## Feature Overview

- **Interactive Parameter Input:**  
  Users can enter customizable memory blocks and processes using comma or space-separated values for dynamic scenario creation.

- **Algorithm Selection:**  
  Choose between three memory allocation strategies: First Fit, Best Fit, and Worst Fit.

- **Step-by-Step Animation:**  
  Visualizes the allocation process with play, pause, step-forward, and step-backward control buttons for fine-grained exploration of each algorithmic step.

- **Real-Time Visualization:**  
  Memory blocks are depicted as colored boxes with clear labels showing allocation status, process IDs, and free memory segments. Animations highlight checks, allocations, splits, and failures as they happen.

- **Playback Speed Control:**  
  A slider allows adjustment of animation speed (milliseconds per step) to suit learner pacing preferences.

- **Execution Timeline:**  
  An interactive timeline slider enables jumping instantly to any point in the allocation process trace for review.

- **Real-Time Statistics:**  
  Displays count of allocated blocks and sum of free (external fragmentation) memory for quantitative insight.

- **Export Capabilities:**  
  - Export the current visualization as a PNG screenshot.  
  - Export the full trace history as a JSON file for offline analysis or grading.

- **Modular Codebase:**  
  Separate HTML, CSS, and JavaScript files with comprehensive comments, designed for clarity, maintainability, and scalability.

- **No External Dependencies:**  
  Runs completely client-side without any server or library requirements, ensuring cross-platform compatibility and easy local deployment.

## Usage Context

This tool serves as an educational resource for computer science students studying operating systems, specifically memory management. It demonstrates fundamental memory allocation strategies visually, helping deepen conceptual understanding through interactive learning.

---

For detailed setup instructions, user interface guides, animation descriptions, and browser compatibility notes, please refer to the accompanying execution guide document.
