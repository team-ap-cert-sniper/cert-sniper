package com.certsniper.global.security;

import com.certsniper.user.entity.User;
import jakarta.annotation.PostConstruct;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.engine.spi.SessionFactoryImplementor;
import org.hibernate.event.service.spi.EventListenerRegistry;
import org.hibernate.event.spi.EventType;
import org.hibernate.event.spi.PostCommitDeleteEventListener;
import org.hibernate.event.spi.PostCommitUpdateEventListener;
import org.hibernate.event.spi.PostDeleteEvent;
import org.hibernate.event.spi.PostUpdateEvent;
import org.hibernate.persister.entity.EntityPersister;
import org.springframework.stereotype.Component;

/** users 행이 수정·삭제되어 커밋되면 LoginUserCache에서 그 회원을 지운다 */
@Component
class UserChangeListener implements PostCommitUpdateEventListener, PostCommitDeleteEventListener {

    private final EntityManagerFactory entityManagerFactory;
    private final LoginUserCache loginUserCache;

    UserChangeListener(EntityManagerFactory entityManagerFactory, LoginUserCache loginUserCache) {
        this.entityManagerFactory = entityManagerFactory;
        this.loginUserCache = loginUserCache;
    }

    @PostConstruct
    void register() {
        EventListenerRegistry registry = entityManagerFactory.unwrap(SessionFactoryImplementor.class)
                .getServiceRegistry()
                .requireService(EventListenerRegistry.class);
        registry.appendListeners(EventType.POST_COMMIT_UPDATE, this);
        registry.appendListeners(EventType.POST_COMMIT_DELETE, this);
    }

    @Override
    public void onPostUpdate(PostUpdateEvent event) {
        evict(event.getEntity());
    }

    @Override
    public void onPostUpdateCommitFailed(PostUpdateEvent event) {
    }

    @Override
    public void onPostDelete(PostDeleteEvent event) {
        evict(event.getEntity());
    }

    @Override
    public void onPostDeleteCommitFailed(PostDeleteEvent event) {
    }

    @Override
    public boolean requiresPostCommitHandling(EntityPersister persister) {
        return User.class.equals(persister.getMappedClass());
    }

    private void evict(Object entity) {
        if (entity instanceof User user) {
            loginUserCache.evict(user.getId());
        }
    }
}
