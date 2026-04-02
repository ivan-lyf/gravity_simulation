#pragma once

struct SceneParams {
    double G = 250.0;
    double dt = 1.0 / 60.0;
    int substeps = 1;
    double softeningEps = 0.01;
    int trailMaxPoints = 120;
};
