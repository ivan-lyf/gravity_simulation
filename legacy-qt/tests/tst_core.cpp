#include <QtTest>

class CoreTests : public QObject {
    Q_OBJECT
private slots:
    void sanity() { QVERIFY(true); }
};

QTEST_APPLESS_MAIN(CoreTests)
#include "tst_core.moc"
