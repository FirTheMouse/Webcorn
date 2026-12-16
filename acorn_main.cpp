#include "web/Webcorn-Core.hpp"

#include <iostream>
#include <iterator>
#include <string>

int main(int argc, char* argv[]) {
    try {
        #ifndef _WIN32
            signal(SIGPIPE, SIG_IGN);
        #endif

        auto* acorn = new Acorn::Webcorn_Core();

        for(int i = 1; i < argc; i++) {
            acorn->uargs << std::string(argv[i]);
            if(std::string_view(argv[i]) == "--fatal-errors") {
                Acorn::ERROR_FATAL.store(true, std::memory_order_relaxed);
            }
        }

        std::string source(
            (std::istreambuf_iterator<char>(std::cin)),
            std::istreambuf_iterator<char>()
        );

        auto root = acorn->process(source);

        if(Acorn::ERROR_FLAG) {
            std::cerr << Acorn::ERROR_MSG << std::endl;
            return 1;
        }

        acorn->run(root);

        return Acorn::ERROR_FLAG ? 1 : 0;

    } catch(const std::exception& e) {
        std::cerr << e.what() << std::endl;
        return 2;
    } catch(...) {
        std::cerr << "Unknown exception" << std::endl;
        return 3;
    }
}