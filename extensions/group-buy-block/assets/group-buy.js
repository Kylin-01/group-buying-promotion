(function () {
  function getTokenFromUrl() {
    const pathParts = window.location.pathname.split("/");
    const tokenFromPath = pathParts[pathParts.length - 1];

    if (tokenFromPath && tokenFromPath.startsWith("GB_")) {
      return tokenFromPath;
    }

    const params = new URLSearchParams(window.location.search);
    return params.get("group_buy_token");
  }

  async function postJson(url, payload) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const text = await res.text();

    let data;

    try {
      data = JSON.parse(text);
    } catch (error) {
      console.error("[Group Buy] Backend did not return JSON:", text);

      throw new Error(
        "لم يتم استلام استجابة صحيحة من الخادم. يرجى المحاولة مرة أخرى."
      );
    }

    if (!res.ok) {
      throw new Error(data.error || "حدث خطأ، يرجى المحاولة مرة أخرى.");
    }

    return data;
  }

  function initGroupBuyWidget() {
    const widget = document.getElementById("group-buy-widget");
    if (!widget) return;

    const createBtn = document.getElementById("group-buy-create-btn");
    const emailInput = document.getElementById("group-buy-email");
    const resultBox = document.getElementById("group-buy-result");
    const message = document.getElementById("group-buy-message");
    const shareInput = document.getElementById("group-buy-share-link");
    const copyBtn = document.getElementById("group-buy-copy-btn");
    const checkoutLink = document.getElementById("group-buy-checkout-link");

    if (!createBtn) return;
    if (createBtn.dataset.bound === "true") return;

    createBtn.dataset.bound = "true";

    const productId = widget.dataset.productId;
    const variantId = widget.dataset.variantId;
    const existingToken = getTokenFromUrl();

    /**
     * 好友参与拼单模式
     */
    if (existingToken) {
      createBtn.textContent = "انضمي إلى الشراء الجماعي";

      if (resultBox) resultBox.style.display = "block";

      if (message) {
        message.innerHTML =
          "أنتِ الآن تنضمين إلى شراء جماعي أنشأته إحدى صديقاتك، العدد الحالي: 1/2.<br>أدخلي بريدك الإلكتروني ثم اضغطي على زر الانضمام.";
      }

      if (shareInput) {
        shareInput.value = existingToken.replace("GB_", "GB-");
      }

      createBtn.addEventListener("click", async function (event) {
        event.preventDefault();
        event.stopPropagation();

        const email = emailInput ? emailInput.value.trim() : "";

        if (!email) {
          alert("يرجى إدخال البريد الإلكتروني أولًا.");
          return;
        }

        try {
          createBtn.disabled = true;
          createBtn.textContent = "جارٍ الانضمام...";

          const data = await postJson("/apps/group-buy/join", {
            token: existingToken,
            email,
          });

          if (data.status === "SUCCESS") {
            if (message) {
              message.innerHTML =
                "اكتمل الشراء الجماعي بنجاح! العدد الحالي: 2/2.<br>لقد حصلتِ على رمز خصم 5٪:";
            }

            if (shareInput) {
              shareInput.value = data.discountCode;
            }

            if (checkoutLink) {
              checkoutLink.style.display = "inline-flex";
              checkoutLink.href = data.checkoutUrl;
              checkoutLink.textContent = "استخدمي خصم 5٪ لإتمام الطلب";
            }

            createBtn.textContent = "تم اكتمال المجموعة";
            createBtn.disabled = true;
          } else {
            if (message) {
              message.innerHTML =
                "تم الانضمام بنجاح، العدد الحالي: " +
                data.currentPeople +
                "/" +
                data.requiredPeople +
                ".";
            }

            createBtn.textContent = "تم الانضمام";
            createBtn.disabled = true;
          }
        } catch (error) {
          console.error("[Group Buy] Join failed:", error);
          alert(error.message);
          createBtn.disabled = false;
          createBtn.textContent = "انضمي إلى الشراء الجماعي";
        }
      });

      console.log("[Group Buy] Formal Arabic join mode:", existingToken);
      return;
    }

    /**
     * 发起拼单模式
     */
    createBtn.addEventListener("click", async function (event) {
      event.preventDefault();
      event.stopPropagation();

      const email = emailInput ? emailInput.value.trim() : "";

      if (!email) {
        alert("يرجى إدخال البريد الإلكتروني أولًا.");
        return;
      }

      try {
        createBtn.disabled = true;
        createBtn.textContent = "جارٍ إنشاء الشراء الجماعي...";

        const data = await postJson("/apps/group-buy/create", {
          productId,
          variantId,
          email,
        });

        if (resultBox) resultBox.style.display = "block";

        if (message) {
          message.innerHTML =
            "تم إنشاء الشراء الجماعي بنجاح، العدد الحالي: " +
            data.currentPeople +
            "/" +
            data.requiredPeople +
            ".<br>انسخي رابط الدعوة وشاركيه مع صديقة، وعند اكتمال المجموعة سيظهر رمز خصم 5٪.";
        }

        if (shareInput) {
          shareInput.value = data.shareUrl;
        }

        if (checkoutLink) {
          checkoutLink.style.display = "none";
        }

        createBtn.textContent = "تم إنشاء الدعوة";
      } catch (error) {
        console.error("[Group Buy] Create failed:", error);
        alert(error.message);
        createBtn.textContent = "ابدئي الشراء الجماعي";
      } finally {
        createBtn.disabled = false;
      }
    });

    if (copyBtn && shareInput) {
      copyBtn.addEventListener("click", async function (event) {
        event.preventDefault();
        event.stopPropagation();

        if (!shareInput.value) return;

        await navigator.clipboard.writeText(shareInput.value);

        copyBtn.textContent = "تم نسخ الرابط";

        setTimeout(function () {
          copyBtn.textContent = "نسخ رابط الدعوة";
        }, 1500);
      });
    }

    console.log("[Group Buy] Formal Arabic script loaded");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGroupBuyWidget);
  } else {
    initGroupBuyWidget();
  }

  document.addEventListener("shopify:section:load", initGroupBuyWidget);
  document.addEventListener("shopify:block:select", initGroupBuyWidget);
})();