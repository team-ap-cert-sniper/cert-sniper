package com.certsniper.global.util;

import java.util.function.Supplier;

/**
 * 처음 쓸 때 한 번만 읽어 두는 값. 서비스 중 바뀌지 않는 기준 데이터(자격증·학교·시험일정·통계)를
 * 요청마다 원격 DB에서 다시 읽지 않도록 메모리에 둔다.
 */
public final class LoadOnce<T> {

    private final Supplier<T> loader;
    private volatile T value;

    public LoadOnce(Supplier<T> loader) {
        this.loader = loader;
    }

    public T get() {
        T loaded = value;
        if (loaded == null) {
            synchronized (this) {
                if (value == null) {
                    value = loader.get();
                }
                loaded = value;
            }
        }
        return loaded;
    }
}
