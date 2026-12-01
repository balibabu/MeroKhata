package com.balibabu.merokhata

import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.facebook.react.views.view.setEdgeToEdgeFeatureFlagOn

class MainActivity : ReactActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    setEdgeToEdgeFeatureFlagOn()
    super.onCreate(savedInstanceState)
  }

  override fun getMainComponentName(): String = "MeroKhata"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
