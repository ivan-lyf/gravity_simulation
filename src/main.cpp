#include <QCoreApplication>
#include <QGuiApplication>
#include <QQmlApplicationEngine>
#include <QQmlContext>

#include "BodiesModel.h"
#include "Simulation.h"

int main(int argc, char *argv[])
{
    QGuiApplication app(argc, argv);

    qmlRegisterType<BodiesModel>("GravitySandbox", 1, 0, "BodiesModel");
    qmlRegisterType<Simulation>("GravitySandbox", 1, 0, "GravitySimulation");

    Simulation simulation;

    QQmlApplicationEngine engine;
    QObject::connect(
        &engine,
        &QQmlApplicationEngine::objectCreationFailed,
        &app,
        []() { QCoreApplication::exit(-1); },
        Qt::QueuedConnection);

    engine.rootContext()->setContextProperty(QStringLiteral("simulation"), &simulation);
    engine.rootContext()->setContextProperty(QStringLiteral("bodiesModel"), simulation.bodiesModel());

    engine.loadFromModule("GravitySandbox", "Main");

    return app.exec();
}
