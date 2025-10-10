#include <QtTest>

#include <algorithm>
#include <cmath>

#include "Body.h"
#include "Simulation.h"

class SimulationTests : public QObject {
    Q_OBJECT

private slots:
    void twoBodyOrbitRemainsStable();
    void momentumConservedWithoutMerges();
    void mergeProducesExpectedProperties();
};

void SimulationTests::twoBodyOrbitRemainsStable()
{
    Simulation simulation;
    simulation.setPaused(true);
    simulation.reset();

    Body primary;
    primary.mass = 1000.0;
    primary.radius = 10.0;
    primary.pos = QVector2D(0.0f, 0.0f);
    primary.vel = QVector2D(0.0f, 0.0f);
    primary.color = Qt::cyan;

    Body orbiter;
    orbiter.mass = 1.0;
    orbiter.radius = 1.0;
    orbiter.pos = QVector2D(100.0f, 0.0f);
    const double orbitalSpeed = std::sqrt(simulation.G() * primary.mass / 100.0);
    orbiter.vel = QVector2D(0.0f, static_cast<float>(orbitalSpeed));
    orbiter.color = Qt::white;

    simulation.addBody(primary);
    simulation.addBody(orbiter);

    const auto initialBodies = simulation.bodiesModel()->bodies();
    QVERIFY2(initialBodies.size() == qsizetype(2), "Expected two bodies after setup");
    const double initialRadius = (initialBodies[1].pos - initialBodies[0].pos).length();

    double maxRelativeDeviation = 0.0;
    for (int i = 0; i < 10'000; ++i) {
        simulation.stepOnce();
        const auto bodies = simulation.bodiesModel()->bodies();
        QCOMPARE(bodies.size(), qsizetype(2));
        const double radius = (bodies[1].pos - bodies[0].pos).length();
        const double deviation = std::abs(radius - initialRadius) / initialRadius;
        maxRelativeDeviation = std::max(maxRelativeDeviation, deviation);
    }

    QVERIFY2(maxRelativeDeviation <= 0.05,
             qPrintable(QStringLiteral("Orbit radius deviated by %1%")
                            .arg(maxRelativeDeviation * 100.0, 0, 'f', 2)));
}

void SimulationTests::momentumConservedWithoutMerges()
{
    Simulation simulation;
    simulation.setPaused(true);
    simulation.reset();

    Body bodyA;
    bodyA.mass = 5.0;
    bodyA.radius = 1.0;
    bodyA.pos = QVector2D(-20.0f, 0.0f);
    bodyA.vel = QVector2D(0.0f, 5.0f);
    bodyA.color = Qt::red;

    Body bodyB;
    bodyB.mass = 5.0;
    bodyB.radius = 1.0;
    bodyB.pos = QVector2D(20.0f, 0.0f);
    bodyB.vel = QVector2D(0.0f, -5.0f);
    bodyB.color = Qt::green;

    simulation.addBody(bodyA);
    simulation.addBody(bodyB);

    const QVector2D initialMomentum = simulation.conservedMomentum();

    for (int i = 0; i < 2'000; ++i) {
        simulation.stepOnce();
    }

    const QVector2D finalMomentum = simulation.conservedMomentum();
    const double difference = (finalMomentum - initialMomentum).length();
    const double tolerance = 1e-3;

    QVERIFY2(difference <= tolerance,
             qPrintable(QStringLiteral("Momentum changed by %1")
                            .arg(difference, 0, 'e', 2)));
}

void SimulationTests::mergeProducesExpectedProperties()
{
    Simulation simulation;
    simulation.setPaused(true);
    simulation.reset();

    Body heavy;
    heavy.mass = 4.0;
    heavy.radius = 2.0;
    heavy.pos = QVector2D(0.0f, 0.0f);
    heavy.vel = QVector2D(1.0f, 0.0f);
    heavy.color = Qt::yellow;

    Body light;
    light.mass = 1.0;
    light.radius = 1.5;
    light.pos = QVector2D(2.0f, 0.0f);
    light.vel = QVector2D(-1.0f, 0.0f);
    light.color = Qt::blue;

    simulation.addBody(heavy);
    simulation.addBody(light);

    simulation.stepOnce();

    const auto bodies = simulation.bodiesModel()->bodies();
    QCOMPARE(bodies.size(), qsizetype(1));

    const double expectedMass = heavy.mass + light.mass;
    const QVector2D expectedVelocity =
        (heavy.mass * heavy.vel + light.mass * light.vel) / expectedMass;
    const QVector2D expectedPosition =
        (heavy.mass * heavy.pos + light.mass * light.pos) / expectedMass;
    const double expectedRadius =
        std::sqrt(heavy.radius * heavy.radius + light.radius * light.radius);
    const QColor expectedColor = heavy.mass >= light.mass ? heavy.color : light.color;

    const Body &merged = bodies.first();
    QCOMPARE(merged.mass, expectedMass);
    QVERIFY((merged.vel - expectedVelocity).length() <= 1e-6);
    QVERIFY((merged.pos - expectedPosition).length() <= 1e-6);
    QVERIFY(std::abs(merged.radius - expectedRadius) <= 1e-6);
    QCOMPARE(merged.color, expectedColor);
    QVERIFY(merged.alive);
}

QTEST_MAIN(SimulationTests)
#include "test_simulation.moc"
