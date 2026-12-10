from services.notification_service import NotificationService


def test_notifications_are_per_user_and_markable(db_session, owners):
    service = NotificationService(db_session)
    alice, bob = owners["alice"], owners["bob"]
    service.push(alice.id, "Hello", "/team")
    assert [n.message for n in service.get_unread(alice.id)] == ["Hello"]
    assert service.get_unread(bob.id) == []
    service.mark_all_read(bob.id)
    assert len(service.get_unread(alice.id)) == 1
    service.mark_all_read(alice.id)
    assert service.get_unread(alice.id) == []
